use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Condvar, Mutex};

/// Buffer circular de bytes con capacidad fija.
///
/// Al superar la capacidad descarta lo más viejo y conserva el orden del resto.
/// Es el límite duro de memoria por sesión (`ARCHITECTURE.md` §8).
#[derive(Debug)]
pub struct RingBuffer {
    data: Vec<u8>,
    start: usize,
    len: usize,
}

impl RingBuffer {
    pub fn new(capacity: usize) -> Self {
        assert!(capacity > 0, "la capacidad del ring buffer debe ser > 0");
        Self {
            data: vec![0; capacity],
            start: 0,
            len: 0,
        }
    }

    pub fn capacity(&self) -> usize {
        self.data.len()
    }

    pub fn len(&self) -> usize {
        self.len
    }

    pub fn is_empty(&self) -> bool {
        self.len == 0
    }

    pub fn push(&mut self, bytes: &[u8]) {
        let capacity = self.data.len();
        if bytes.is_empty() {
            return;
        }
        if bytes.len() >= capacity {
            self.data.copy_from_slice(&bytes[bytes.len() - capacity..]);
            self.start = 0;
            self.len = capacity;
            return;
        }

        let write_at = (self.start + self.len) % capacity;
        let overflow = (self.len + bytes.len()).saturating_sub(capacity);

        let first = bytes.len().min(capacity - write_at);
        self.data[write_at..write_at + first].copy_from_slice(&bytes[..first]);
        if first < bytes.len() {
            let rest = bytes.len() - first;
            self.data[..rest].copy_from_slice(&bytes[first..]);
        }

        self.start = (self.start + overflow) % capacity;
        self.len = self.len + bytes.len() - overflow;
    }

    /// Copia ordenada de lo retenido (de lo más viejo a lo más nuevo).
    pub fn snapshot(&self) -> Vec<u8> {
        let capacity = self.data.len();
        let mut out = Vec::with_capacity(self.len);
        if self.len == 0 {
            return out;
        }
        let end = self.start + self.len;
        if end <= capacity {
            out.extend_from_slice(&self.data[self.start..end]);
        } else {
            out.extend_from_slice(&self.data[self.start..]);
            out.extend_from_slice(&self.data[..end - capacity]);
        }
        out
    }
}

/// Control de flujo entre el lector del PTY y el consumidor de la UI.
///
/// El productor registra el backlog pendiente; al superar el high-water mark
/// pausa la lectura. El ack de la UI lo reduce y reanuda por debajo del low-water.
#[derive(Debug, Default)]
pub struct FlowController {
    pending: AtomicUsize,
    high: usize,
    low: usize,
    paused: Mutex<bool>,
    resumed: Condvar,
}

impl FlowController {
    pub fn new(high: usize, low: usize) -> Self {
        assert!(low < high, "low-water debe ser menor que high-water");
        Self {
            pending: AtomicUsize::new(0),
            high,
            low,
            paused: Mutex::new(false),
            resumed: Condvar::new(),
        }
    }

    pub fn pending(&self) -> usize {
        self.pending.load(Ordering::SeqCst)
    }

    pub fn is_paused(&self) -> bool {
        *self.paused.lock().expect("lock de flow control")
    }

    /// Registra salida pendiente. Devuelve `true` si hay que pausar el lector.
    pub fn record_output(&self, bytes: usize) -> bool {
        let pending = self.pending.fetch_add(bytes, Ordering::SeqCst) + bytes;
        pending >= self.high
    }

    /// Confirma consumo. Devuelve `true` si corresponde reanudar.
    pub fn ack(&self, bytes: usize) -> bool {
        let mut pending = self.pending.load(Ordering::SeqCst);
        loop {
            let next = pending.saturating_sub(bytes);
            match self.pending.compare_exchange(
                pending,
                next,
                Ordering::SeqCst,
                Ordering::SeqCst,
            ) {
                Ok(_) => return next < self.low,
                Err(actual) => pending = actual,
            }
        }
    }

    pub fn pause(&self) {
        *self.paused.lock().expect("lock de flow control") = true;
    }

    pub fn resume(&self) {
        let mut paused = self.paused.lock().expect("lock de flow control");
        if *paused {
            *paused = false;
            self.resumed.notify_all();
        }
    }

    /// Bloquea el lector mientras el consumidor esté atrasado.
    pub fn wait_while_paused(&self) {
        let mut paused = self.paused.lock().expect("lock de flow control");
        while *paused {
            paused = self.resumed.wait(paused).expect("wait de flow control");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pattern(len: usize) -> Vec<u8> {
        (0..len).map(|i| (i % 251) as u8).collect()
    }

    #[test]
    fn ring_buffer_never_exceeds_two_mib_and_keeps_order() {
        use crate::modules::terminal::domain::entities::OUTPUT_RING_BYTES;

        const CAP: usize = 2 * 1024 * 1024;
        assert_eq!(
            OUTPUT_RING_BYTES, CAP,
            "el producto debe configurar el ring en 2 MiB"
        );

        let mut ring = RingBuffer::new(OUTPUT_RING_BYTES);
        let data = pattern(3 * 1024 * 1024);

        // Chunks irregulares para forzar el wrap-around.
        let step = 777_777;
        let mut offset = 0;
        while offset < data.len() {
            let end = (offset + step).min(data.len());
            ring.push(&data[offset..end]);
            assert!(ring.len() <= CAP);
            offset = end;
        }

        assert_eq!(ring.len(), CAP);
        assert_eq!(ring.capacity(), CAP);
        assert_eq!(ring.snapshot(), data[data.len() - CAP..].to_vec());
    }

    #[test]
    fn ring_buffer_single_chunk_larger_than_capacity_keeps_tail() {
        let mut ring = RingBuffer::new(4);
        ring.push(b"1234567890");
        assert_eq!(ring.len(), 4);
        assert_eq!(ring.snapshot(), b"7890");
    }

    #[test]
    fn ring_buffer_preserves_order_across_wraps() {
        let mut ring = RingBuffer::new(5);
        ring.push(b"abc");
        ring.push(b"de");
        ring.push(b"fgh");
        assert_eq!(ring.snapshot(), b"defgh");
    }

    #[test]
    fn flow_pauses_high_and_resumes_low() {
        let flow = FlowController::new(100, 40);
        assert!(!flow.record_output(60));
        assert!(flow.record_output(50));
        assert_eq!(flow.pending(), 110);

        flow.pause();
        assert!(flow.is_paused());

        assert!(!flow.ack(50));
        assert_eq!(flow.pending(), 60);
        assert!(flow.ack(30));
        assert_eq!(flow.pending(), 30);

        flow.resume();
        assert!(!flow.is_paused());
    }

    #[test]
    fn ack_saturates_at_zero() {
        let flow = FlowController::new(100, 40);
        flow.record_output(10);
        assert!(flow.ack(50));
        assert_eq!(flow.pending(), 0);
    }
}
