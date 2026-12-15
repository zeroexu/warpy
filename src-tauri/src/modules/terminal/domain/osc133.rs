//! Parser de OSC 133 (shell integration) sobre bytes del PTY.
//!
//! Es dominio puro: no conoce xterm, React ni Tauri. Consume bytes y emite bloques de
//! comando o texto libre. Los marcadores son:
//!
//! - `ESC ] 133 ; A BEL` — inicio del prompt
//! - `ESC ] 133 ; B BEL` — fin del prompt / inicio de la línea de comando
//! - `ESC ] 133 ; C BEL` — inicio de la salida del comando
//! - `ESC ] 133 ; D [; exit] BEL` — fin del comando y exit code (opcional)
//!
//! Sin marcadores OSC 133 todo el texto sale como `FreeOutput` (degradación limpia).

use serde::Serialize;

/// Tope de captura por bloque. La salida cruda ya vive en el ring y en xterm; el bloque es
/// metadata acotada (`ARCHITECTURE.md` §8). Si se excede, el bloque queda `truncated`.
pub const MAX_BLOCK_CAPTURE_BYTES: usize = 64 * 1024;

/// Tope para una OSC sin terminar antes de rendirse y tratarla como texto.
const MAX_OSC_BYTES: usize = 8 * 1024;

const ESC: u8 = 0x1b;
const BEL: u8 = 0x07;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandBlock {
    pub command: String,
    pub output: String,
    pub exit_code: Option<i32>,
    /// La captura superó `MAX_BLOCK_CAPTURE_BYTES` y se descartó el resto.
    pub truncated: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum BlockStatus {
    Succeeded,
    Failed,
    Unknown,
}

impl CommandBlock {
    /// Un exit code ausente no es éxito ni fallo: es `Unknown`.
    pub fn status(&self) -> BlockStatus {
        match self.exit_code {
            Some(0) => BlockStatus::Succeeded,
            Some(_) => BlockStatus::Failed,
            None => BlockStatus::Unknown,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Osc133Event {
    Block(CommandBlock),
    FreeOutput(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Phase {
    Ground,
    Prompt,
    Command,
    Output,
}

pub struct Osc133Parser {
    phase: Phase,
    /// Bytes al final de un chunk que pueden ser el inicio de una OSC incompleta.
    pending: Vec<u8>,
    /// Sufijo UTF-8 incompleto del último `FreeOutput`: se completa con el próximo chunk.
    free_carry: Vec<u8>,
    command: Vec<u8>,
    output: Vec<u8>,
    /// Bytes ya capturados para el bloque en curso (comando + salida comparten el tope).
    captured_bytes: usize,
    truncated: bool,
}

impl Default for Osc133Parser {
    fn default() -> Self {
        Self {
            phase: Phase::Ground,
            pending: Vec::new(),
            free_carry: Vec::new(),
            command: Vec::new(),
            output: Vec::new(),
            captured_bytes: 0,
            truncated: false,
        }
    }
}

impl Osc133Parser {
    pub fn new() -> Self {
        Self::default()
    }

    /// Consume un chunk de bytes y devuelve los eventos en orden.
    pub fn push(&mut self, bytes: &[u8]) -> Vec<Osc133Event> {
        let mut events = Vec::new();
        self.pending.extend_from_slice(bytes);
        self.drain(&mut events);
        events
    }

    /// Cierra el stream (fin de sesión). Si quedó un comando abierto sin D, emite el bloque
    /// con el exit code del proceso (o `None` si no se conoce).
    pub fn finish_with(&mut self, exit_code: Option<i32>) -> Vec<Osc133Event> {
        let mut events = Vec::new();
        if !self.pending.is_empty() {
            let rest = std::mem::take(&mut self.pending);
            self.text(&rest, &mut events);
        }
        self.flush_free(&mut events);
        if matches!(self.phase, Phase::Command | Phase::Output) {
            self.emit_block(exit_code, &mut events);
        }
        self.phase = Phase::Ground;
        events
    }

    fn drain(&mut self, events: &mut Vec<Osc133Event>) {
        loop {
            let Some(esc_pos) = self.pending.iter().position(|byte| *byte == ESC) else {
                let text = std::mem::take(&mut self.pending);
                self.text(&text, events);
                return;
            };

            if esc_pos > 0 {
                let text: Vec<u8> = self.pending.drain(..esc_pos).collect();
                self.text(&text, events);
            }

            // `pending[0]` es ESC.
            if self.pending.len() < 2 {
                return;
            }
            if self.pending[1] != b']' {
                let esc = self.pending.remove(0);
                self.text(&[esc], events);
                continue;
            }

            match find_osc_end(&self.pending) {
                None => {
                    if self.pending.len() > MAX_OSC_BYTES {
                        let all = std::mem::take(&mut self.pending);
                        self.text(&all, events);
                    }
                    return;
                }
                Some(sequence_len) => {
                    let sequence: Vec<u8> = self.pending.drain(..sequence_len).collect();
                    if !self.marker(&sequence, events) {
                        self.text(&sequence, events);
                    }
                }
            }
        }
    }

    fn text(&mut self, bytes: &[u8], events: &mut Vec<Osc133Event>) {
        if bytes.is_empty() {
            return;
        }
        match self.phase {
            Phase::Ground | Phase::Prompt => {
                // Un carácter UTF-8 puede quedar partido entre chunks: se retiene el sufijo
                // incompleto hasta el próximo fragmento en vez de emitir U+FFFD.
                self.free_carry.extend_from_slice(bytes);
                let decoded = take_utf8(&mut self.free_carry);
                if !decoded.is_empty() {
                    events.push(Osc133Event::FreeOutput(decoded));
                }
            }
            Phase::Command => capture(
                &mut self.command,
                bytes,
                &mut self.captured_bytes,
                &mut self.truncated,
            ),
            Phase::Output => capture(
                &mut self.output,
                bytes,
                &mut self.captured_bytes,
                &mut self.truncated,
            ),
        }
    }

    fn flush_free(&mut self, events: &mut Vec<Osc133Event>) {
        if self.free_carry.is_empty() {
            return;
        }
        let carry = std::mem::take(&mut self.free_carry);
        events.push(Osc133Event::FreeOutput(
            String::from_utf8_lossy(&carry).into_owned(),
        ));
    }

    /// Devuelve `true` si la secuencia era un marcador OSC 133 consumido como evento.
    fn marker(&mut self, sequence: &[u8], events: &mut Vec<Osc133Event>) -> bool {
        let body_end = if sequence.last() == Some(&BEL) {
            sequence.len() - 1
        } else {
            // ST: ESC \ al final
            sequence.len().saturating_sub(2)
        };
        if body_end <= 2 {
            return false;
        }
        let body = &sequence[2..body_end];
        let (code, payload) = match body.iter().position(|byte| *byte == b';') {
            Some(index) => (&body[..index], &body[index + 1..]),
            None => (body, &[][..]),
        };
        if code != b"133" {
            return false;
        }
        let Some(marker) = payload.first() else {
            return false;
        };
        if !matches!(*marker, b'A' | b'B' | b'C' | b'D') {
            return false;
        }
        // Cualquier incompleto UTF-8 anterior al marcador no puede completarse: se descarta
        // como reemplazo antes de cambiar de fase.
        self.flush_free(events);

        match *marker {
            b'A' => {
                if matches!(self.phase, Phase::Command | Phase::Output) {
                    self.emit_block(None, events);
                }
                self.phase = Phase::Prompt;
            }
            b'B' => {
                self.phase = Phase::Command;
                self.command.clear();
                self.output.clear();
                self.captured_bytes = 0;
                self.truncated = false;
            }
            b'C' => {
                self.phase = Phase::Output;
                self.output.clear();
            }
            b'D' => {
                let exit_code = parse_exit_code(payload);
                if matches!(self.phase, Phase::Command | Phase::Output) {
                    self.emit_block(exit_code, events);
                }
                self.phase = Phase::Ground;
            }
            _ => return false,
        }
        true
    }

    fn emit_block(&mut self, exit_code: Option<i32>, events: &mut Vec<Osc133Event>) {
        let command = String::from_utf8_lossy(&self.command)
            .trim_end_matches(['\r', '\n'])
            .to_string();
        let output = String::from_utf8_lossy(&self.output).into_owned();
        events.push(Osc133Event::Block(CommandBlock {
            command,
            output,
            exit_code,
            truncated: self.truncated,
        }));
        self.command.clear();
        self.output.clear();
        self.captured_bytes = 0;
        self.truncated = false;
    }
}

/// Decodifica UTF-8 de forma streaming: emite todo lo válido/inválido y retiene en `buffer`
/// el sufijo incompleto que puede completarse con el próximo chunk.
fn take_utf8(buffer: &mut Vec<u8>) -> String {
    let mut out = String::new();
    loop {
        match std::str::from_utf8(buffer) {
            Ok(valid) => {
                out.push_str(valid);
                buffer.clear();
                return out;
            }
            Err(error) => {
                let valid_up_to = error.valid_up_to();
                if valid_up_to > 0 {
                    if let Ok(valid) = std::str::from_utf8(&buffer[..valid_up_to]) {
                        out.push_str(valid);
                    }
                }
                match error.error_len() {
                    Some(invalid_len) => {
                        out.push('\u{FFFD}');
                        buffer.drain(..valid_up_to + invalid_len);
                    }
                    None => {
                        if valid_up_to > 0 {
                            buffer.drain(..valid_up_to);
                        }
                        return out;
                    }
                }
            }
        }
    }
}

fn capture(buffer: &mut Vec<u8>, bytes: &[u8], captured: &mut usize, truncated: &mut bool) {
    let room = MAX_BLOCK_CAPTURE_BYTES.saturating_sub(*captured);
    if room == 0 {
        if !bytes.is_empty() {
            *truncated = true;
        }
        return;
    }
    let take = bytes.len().min(room);
    buffer.extend_from_slice(&bytes[..take]);
    *captured += take;
    if take < bytes.len() {
        *truncated = true;
    }
}

/// Largo total de la OSC completa que empieza en `bytes[0]` (`ESC ] ...`), si ya terminó.
fn find_osc_end(bytes: &[u8]) -> Option<usize> {
    let mut index = 2;
    while index < bytes.len() {
        if bytes[index] == BEL {
            return Some(index + 1);
        }
        if bytes[index] == ESC {
            if index + 1 >= bytes.len() {
                return None;
            }
            if bytes[index + 1] == b'\\' {
                return Some(index + 2);
            }
        }
        index += 1;
    }
    None
}

fn parse_exit_code(payload: &[u8]) -> Option<i32> {
    let rest = payload.get(1..)?;
    let digits = rest.strip_prefix(b";")?;
    let end = digits
        .iter()
        .position(|byte| *byte == b';')
        .unwrap_or(digits.len());
    std::str::from_utf8(&digits[..end])
        .ok()
        .and_then(|value| value.trim().parse().ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn only_blocks(events: Vec<Osc133Event>) -> Vec<CommandBlock> {
        events
            .into_iter()
            .filter_map(|event| match event {
                Osc133Event::Block(block) => Some(block),
                Osc133Event::FreeOutput(_) => None,
            })
            .collect()
    }

    #[test]
    fn osc133_ac1_one_block_and_two_blocks_in_order() {
        let mut parser = Osc133Parser::new();
        let events = parser.push(
            b"\x1b]133;A\x07\x1b]133;B\x07echo hola\r\n\x1b]133;C\x07hola\r\n\x1b]133;D;0\x07",
        );
        let blocks = only_blocks(events);
        assert_eq!(blocks.len(), 1);
        assert_eq!(blocks[0].command, "echo hola");
        assert_eq!(blocks[0].output, "hola\r\n");
        assert_eq!(blocks[0].exit_code, Some(0));
        assert_eq!(blocks[0].status(), BlockStatus::Succeeded);
        assert!(!blocks[0].truncated);

        let mut parser = Osc133Parser::new();
        let events = parser.push(
            b"\x1b]133;A\x07\x1b]133;B\x07echo uno\r\n\x1b]133;C\x07uno\r\n\x1b]133;D;0\x07\
              \x1b]133;A\x07\x1b]133;B\x07false\r\n\x1b]133;C\x07\x1b]133;D;1\x07",
        );
        let blocks = only_blocks(events);
        assert_eq!(blocks.len(), 2);
        assert_eq!(blocks[0].command, "echo uno");
        assert_eq!(blocks[0].output, "uno\r\n");
        assert_eq!(blocks[0].exit_code, Some(0));
        assert_eq!(blocks[1].command, "false");
        assert_eq!(blocks[1].output, "");
        assert_eq!(blocks[1].exit_code, Some(1));
    }

    #[test]
    fn osc133_ac2_without_markers_there_are_no_blocks_and_no_loss() {
        let mut parser = Osc133Parser::new();
        let events = parser.push(b"hola\n");
        assert!(only_blocks(events.clone()).is_empty());
        assert_eq!(
            events,
            vec![Osc133Event::FreeOutput("hola\n".to_string())]
        );

        // El texto partido entre chunks sigue saliendo como salida libre.
        let mut parser = Osc133Parser::new();
        let mut tail = parser.push(b"hol");
        tail.extend(parser.push(b"a\n"));
        assert!(only_blocks(tail.clone()).is_empty());
        let joined: String = tail
            .into_iter()
            .filter_map(|event| match event {
                Osc133Event::FreeOutput(text) => Some(text),
                Osc133Event::Block(_) => None,
            })
            .collect();
        assert_eq!(joined, "hola\n");
    }

    #[test]
    fn osc133_ac2_multibyte_split_across_chunks_is_reconstructed_without_loss() {
        let text = "hola ñandú ✓ 你好\n";
        let input = text.as_bytes();
        for split in 0..=input.len() {
            let mut parser = Osc133Parser::new();
            let mut reconstructed = String::new();
            for event in parser
                .push(&input[..split])
                .into_iter()
                .chain(parser.push(&input[split..]))
            {
                match event {
                    Osc133Event::FreeOutput(fragment) => reconstructed.push_str(&fragment),
                    Osc133Event::Block(_) => panic!("sin marcadores no puede haber bloques"),
                }
            }
            assert_eq!(reconstructed, text, "corte en el byte {split}");
        }
    }

    #[test]
    fn osc133_capture_limit_is_shared_between_command_and_output() {
        let mut parser = Osc133Parser::new();
        let mut payload = Vec::new();
        payload.extend_from_slice(b"\x1b]133;B\x07");
        payload.extend(std::iter::repeat_n(b'c', 40 * 1024));
        payload.extend_from_slice(b"\x1b]133;C\x07");
        payload.extend(std::iter::repeat_n(b'o', 40 * 1024));
        payload.extend_from_slice(b"\x1b]133;D;0\x07");

        let blocks = only_blocks(parser.push(&payload));
        assert_eq!(blocks.len(), 1);
        assert!(blocks[0].truncated, "el recorte debe marcarse");
        assert_eq!(
            blocks[0].command.len() + blocks[0].output.len(),
            MAX_BLOCK_CAPTURE_BYTES,
            "comando y salida comparten el tope por bloque"
        );
        assert_eq!(blocks[0].command.len(), 40 * 1024);
        assert_eq!(
            blocks[0].output.len(),
            MAX_BLOCK_CAPTURE_BYTES - 40 * 1024
        );
    }

    #[test]
    fn osc133_ac3_nonzero_fails_and_absent_is_unknown() {
        let mut parser = Osc133Parser::new();
        let blocks = only_blocks(parser.push(
            b"\x1b]133;B\x07false\r\n\x1b]133;C\x07\x1b]133;D;2\x07",
        ));
        assert_eq!(blocks.len(), 1);
        assert_eq!(blocks[0].exit_code, Some(2));
        assert_eq!(blocks[0].status(), BlockStatus::Failed);

        let mut parser = Osc133Parser::new();
        let blocks = only_blocks(parser.push(
            b"\x1b]133;B\x07echo algo\r\n\x1b]133;C\x07algo\r\n\x1b]133;D\x07",
        ));
        assert_eq!(blocks.len(), 1);
        assert_eq!(blocks[0].exit_code, None);
        assert_eq!(blocks[0].status(), BlockStatus::Unknown);
        assert_ne!(blocks[0].status(), BlockStatus::Failed);
        assert_ne!(blocks[0].status(), BlockStatus::Succeeded);
    }

    #[test]
    fn osc133_marker_split_across_chunks_and_st_terminator() {
        let mut parser = Osc133Parser::new();
        let mut events = parser.push(b"\x1b]13");
        events.extend(parser.push(b"3;B\x07echo hola\r\n\x1b]133;C\x07"));
        events.extend(parser.push(b"hola\r\n\x1b]133;D;0\x1b\\"));
        let blocks = only_blocks(events);
        assert_eq!(blocks.len(), 1);
        assert_eq!(blocks[0].command, "echo hola");
        assert_eq!(blocks[0].output, "hola\r\n");
        assert_eq!(blocks[0].exit_code, Some(0));
    }

    #[test]
    fn osc133_finish_with_process_exit_code_flushes_open_block() {
        let mut parser = Osc133Parser::new();
        assert!(parser
            .push(b"\x1b]133;B\x07sleep 10\r\n\x1b]133;C\x07parcial")
            .is_empty());
        let blocks = only_blocks(parser.finish_with(Some(130)));
        assert_eq!(blocks.len(), 1);
        assert_eq!(blocks[0].command, "sleep 10");
        assert_eq!(blocks[0].output, "parcial");
        assert_eq!(blocks[0].exit_code, Some(130));
        assert_eq!(blocks[0].status(), BlockStatus::Failed);
    }

    #[test]
    fn osc133_other_osc_sequences_pass_through_as_text() {
        let mut parser = Osc133Parser::new();
        let events = parser.push(b"\x1b]0;titulo\x07hola");
        assert!(only_blocks(events.clone()).is_empty());
        let joined: String = events
            .into_iter()
            .filter_map(|event| match event {
                Osc133Event::FreeOutput(text) => Some(text),
                Osc133Event::Block(_) => None,
            })
            .collect();
        assert_eq!(joined, "\x1b]0;titulo\x07hola");
    }
}
