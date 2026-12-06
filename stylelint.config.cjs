module.exports = {
  extends: ['stylelint-config-standard', 'stylelint-config-html/astro'],
  rules: {
    'declaration-no-important': true,
    // Astro のスコープ外指定 :global() を許可する
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global'] }],
    // Safari 対応のため -webkit- 付きの指定を残す
    'property-no-vendor-prefix': [true, { ignoreProperties: ['-webkit-backdrop-filter', '-webkit-background-clip'] }],
  },
};
