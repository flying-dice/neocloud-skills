<script>
  /** The card's pale tile in the accent with the skill's glyph. */
  let { symbol, size = 20 } = $props();
</script>

<span class="ui-list-icon-tile ui-list-icon-tile--tinted" aria-hidden="true">
  <ui-image-view image={symbol} point-size={size} tint-color="currentColor"></ui-image-view>
</span>
