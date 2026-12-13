export default {
  extends: ["stylelint-config-standard"],
  rules: {
    "declaration-no-important": true,
    "color-no-hex": true,
    "color-named": "never",
    "function-disallowed-list": ["rgb", "rgba", "hsl", "hsla", "oklch", "oklab"],
    "custom-property-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*$",
    "selector-class-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$",
    "declaration-property-unit-disallowed-list": {
      "font-size": ["px", "em"],
      "/^(margin|padding)(-.*)?$/": ["px", "em"],
      "gap": ["px", "em"],
      "/^(width|height|min-width|min-height|max-width|max-height|top|right|bottom|left|inset.*)$/": ["px", "em"],
      "border-radius": ["px"],
      "letter-spacing": ["px"]
    },
    "declaration-property-unit-allowed-list": {
      "/^border(-(top|right|bottom|left))?$/": ["px"],
      "/^border(-(top|right|bottom|left))?-width$/": ["px"],
      "outline": ["px"],
      "outline-width": ["px"],
      "box-shadow": ["px"]
    },
    "unit-disallowed-list": ["pt", "pc", "in", "cm", "mm"],
    "selector-max-id": 1,
    "no-duplicate-selectors": true,
    "property-no-unknown": true,
    "value-keyword-case": null,
    "custom-property-empty-line-before": null,
    "color-hex-length": null
  },
  overrides: [
    {
      files: [
        "**/tokens.css",
        "**/themes/**/*.css",
        "**/theme/**/*.css",
        "**/design/**/*.css"
      ],
      rules: {
        "color-no-hex": null,
        "function-disallowed-list": null,
        "declaration-property-unit-disallowed-list": null,
        "custom-property-pattern": null
      }
    },
    {
      files: ["**/reset.css"],
      rules: {
        "declaration-no-important": null
      }
    }
  ]
};
