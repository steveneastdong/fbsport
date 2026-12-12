<script setup>
defineProps({ name: String, size: { type: [Number, String], default: 20 } })
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon">
    <template v-if="name === 'menu'"><path d="M3 6h18M3 12h12M3 18h18" /></template>
    <template v-else-if="name === 'book'"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z" /><path d="M4 19a2 2 0 0 1 2-2h13" /><path d="M9 7h6M9 10.5h4" /></template>
    <template v-else-if="name === 'help'"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" /><path d="M12 17h.01" /></template>
    <template v-else-if="name === 'speaker'"><path d="M4 10v4h3l5 4V6L7 10H4z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></template>
    <template v-else-if="name === 'search'"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></template>
    <template v-else-if="name === 'records'"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></template>
    <template v-else-if="name === 'refresh'"><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" /></template>
    <template v-else-if="name === 'eye'"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></template>
    <template v-else-if="name === 'eye-off'"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6" /></template>
    <template v-else-if="name === 'close'"><path d="M6 6l12 12M18 6 6 18" /></template>
    <template v-else-if="name === 'check'"><path d="M5 12.5l4.5 4.5L19 7" /></template>
    <template v-else-if="name === 'smile'"><circle cx="12" cy="12" r="9" /><path d="M8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" /></template>
    <template v-else-if="name === 'info'"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></template>
    <template v-else-if="name === 'pause'"><path d="M8 5v14M16 5v14" stroke-width="3" /></template>
    <template v-else-if="name === 'pip'"><rect x="2" y="4" width="20" height="16" rx="2" /><rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'muted'"><path d="M3 10v4h4l5 4V6l-5 4H3zM16 10l5 5M21 10l-5 5" /></template>
    <template v-else-if="name === 'fullscreen'"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5" /></template>
    <template v-else-if="name === 'shrink'"><path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4" /></template>
    <template v-else-if="name === 'play'"><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" /></template>
    <template v-else-if="name === 'back'"><path d="M15 5l-7 7 7 7" /></template>
    <template v-else-if="name === 'right'"><path d="M9 5l7 7-7 7" /></template>
    <template v-else-if="name === 'down'"><path d="M6 9l6 6 6-6" /></template>
    <template v-else-if="name === 'up'"><path d="M6 15l6-6 6 6" /></template>
    <template v-else-if="name === 'double-down'"><path d="M6 6l6 6 6-6M6 12l6 6 6-6" /></template>
    <template v-else-if="name === 'double-up'"><path d="M6 12l6-6 6 6M6 18l6-6 6 6" /></template>
    <template v-else-if="name === 'trash'"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></template>
    <template v-else-if="name === 'bell'"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></template>
    <template v-else-if="name === 'star'"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></template>
    <template v-else-if="name === 'swap'"><path d="M4 9h14l-4-4M20 15H6l4 4" /></template>
    <template v-else-if="name === 'top'"><path d="M5 4h14M12 20V8M6 14l6-6 6 6" /></template>
    <template v-else-if="name === 'fire'"><path d="M12 22c4 0 7-2.8 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4.2 3 7 7 7z" /></template>
    <template v-else-if="name === 'backspace'"><path d="M21 5H8l-6 7 6 7h13z" /><path d="M12 9l6 6M18 9l-6 6" /></template>
    <template v-else-if="name === 'keyboard'"><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></template>
    <template v-else-if="name === 'copy'"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></template>
    <template v-else-if="name === 'lock'"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></template>
    <template v-else-if="name === 'tv'"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M8 2l4 4 4-4" /></template>
    <template v-else-if="name === 'pitch'"><rect x="2" y="5" width="20" height="14" rx="1" /><path d="M12 5v14" /><circle cx="12" cy="12" r="2.5" /><path d="M2 9h3v6H2M22 9h-3v6h3" /></template>
    <template v-else-if="name === 'corner'"><path d="M5 21V3l10 4-10 4" /></template>
    <template v-else-if="name === 'all'"><g stroke-width="1.8"><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><circle cx="8" cy="16" r="3" /><circle cx="16" cy="16" r="3" /></g></template>
    <template v-else-if="name === 'football'"><circle cx="12" cy="12" r="9.5" /><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z" /><path d="M12 7.5V2.6M16 10.4l4.6-1.5M14.5 15.1l2.8 4M9.5 15.1l-2.8 4M8 10.4 3.4 8.9" /></template>
    <template v-else-if="name === 'basketball'"><circle cx="12" cy="12" r="9.5" /><path d="M2.5 12h19M12 2.5v19M5.3 5.3c3.6 3.6 3.6 9.8 0 13.4M18.7 5.3c-3.6 3.6-3.6 9.8 0 13.4" /></template>
    <template v-else-if="name === 'volleyball'"><circle cx="12" cy="12" r="9.5" /><path d="M12 2.5c-1 4.5 0 8 3.2 10.8M21.2 9.6c-4.3-1.3-8 .2-11.2 3.4M6.3 19.6c1.6-4.2 4.6-6.6 9-7.3" /></template>
    <template v-else-if="name === 'mma'"><path d="M7 10V6.5a2 2 0 014 0V9m0-2.5a2 2 0 014 0V9m0-1a2 2 0 013.5 1.3V14a6 6 0 01-6 6h-1.5A6.5 6.5 0 015 13.5V11a2 2 0 012-2h4" /></template>
    <template v-else-if="name === 'boxing'"><path d="M6 13V8a5 5 0 015-5h2a5 5 0 015 5v3a4 4 0 01-4 4H9" /><path d="M6 13a3 3 0 013-3h3M7 15h9v5H7z" /></template>
    <template v-else-if="name === 'darts'"><circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="5.5" /><circle cx="12" cy="12" r="1.5" /><path d="M12 12l8-8M17 4h3v3" /></template>
    <template v-else-if="name === 'racing'"><path d="M4 21V4M4 4h14l-2.5 4L18 12H4" /><path d="M8 4v8M12 4v8M4 8h14" /></template>
    <template v-else-if="name === 'moto'"><circle cx="5.5" cy="16.5" r="3.5" /><circle cx="18.5" cy="16.5" r="3.5" /><path d="M5.5 16.5l4-7h5l4 7M12 9.5l-1.5-3H8M14.5 9.5l2-3h2" /></template>
    <template v-else-if="name === 'cycling'"><circle cx="5.5" cy="16.5" r="3.5" /><circle cx="18.5" cy="16.5" r="3.5" /><path d="M5.5 16.5L9 9h6l3.5 7.5M9 9l3 7.5L15 9M8 6h3" /></template>
    <template v-else-if="name === 'olympics'"><circle cx="6" cy="10" r="3.2" /><circle cx="12" cy="10" r="3.2" /><circle cx="18" cy="10" r="3.2" /><circle cx="9" cy="14" r="3.2" /><circle cx="15" cy="14" r="3.2" /></template>
    <template v-else-if="name === 'medal'"><circle cx="12" cy="15" r="5.5" /><path d="M8.5 10.5L6 3h4l2 5 2-5h4l-2.5 7.5M12 12.5v5" /></template>
    <template v-else-if="name === 'prediction'"><path d="M4 19l5-6 4 3 7-9" /><path d="M15 7h5v5" /><path d="M3 21h18" /></template>
    <template v-else-if="name === 'specials'"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" /></template>
    <template v-else-if="name === 'amfootball'"><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-35 12 12)" /><path d="M9 15l6-6M10.5 10.5l1.5 1.5M12 9l1.5 1.5M9 12l1.5 1.5" /></template>
    <template v-else-if="name === 'rugby'"><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-35 12 12)" /><path d="M5.5 18.5c4-1.5 9-6.5 13-13" /></template>
    <template v-else-if="name === 'waterpolo'"><circle cx="12" cy="10" r="7" /><path d="M5.5 7.5c3 2 10 2 13 0M12 3v14M2 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0" /></template>
    <template v-else-if="name === 'floorball'"><path d="M6 3l7 13.5c.5.9 1.3 1.5 2.3 1.5H20" /><circle cx="7" cy="19" r="2.5" /></template>
    <template v-else-if="name === 'golf'"><path d="M8 21V3l9 4-9 4" /><ellipse cx="11" cy="21" rx="7" ry="1.5" /></template>
    <template v-else-if="name === 'baseball'"><circle cx="12" cy="12" r="9.5" /><path d="M7 4.2c1.8 2.2 2.6 4.8 2.6 7.8s-.8 5.6-2.6 7.8M17 4.2c-1.8 2.2-2.6 4.8-2.6 7.8s.8 5.6 2.6 7.8" /></template>
    <template v-else-if="name === 'cricket'"><path d="M4 20l9.5-9.5M11.5 8.5l4-4 4 4-4 4z" /><circle cx="6" cy="6" r="2.2" /></template>
    <template v-else-if="name === 'handball'"><circle cx="12" cy="12" r="9.5" /><path d="M12 2.5v19M3 9.5c3 1.5 6 1.5 9 0s6-1.5 9 0M3 14.5c3-1.5 6-1.5 9 0s6 1.5 9 0" /></template>
    <template v-else-if="name === 'hockey'"><path d="M5 3l6 13.5c.4.9 1.2 1.5 2.2 1.5H19M5 3h2.5l5.5 12" /><ellipse cx="17" cy="20" rx="3" ry="1.3" /></template>
    <template v-else-if="name === 'snooker'"><path d="M3 21L17 7" /><circle cx="18.5" cy="5.5" r="2.5" /><circle cx="7" cy="8" r="2.2" /><circle cx="12.5" cy="15.5" r="2.2" /></template>
    <template v-else-if="name === 'pool'"><circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="11" r="3.6" /><path d="M11.2 9.5h1.6M12 9.5v3.2" /></template>
    <template v-else-if="name === 'badminton'"><path d="M8.5 15.5L4 20" /><circle cx="9.5" cy="14.5" r="2" /><path d="M11 13l6.5-9.5M11 13l9-2.5M11 13l8-6.5" /><path d="M17.5 3.5c1.5.3 2.8 1.6 3 3l-.5 4" /></template>
    <template v-else-if="name === 'tabletennis'"><circle cx="9.5" cy="9.5" r="6.5" /><path d="M14.2 14.2l5.3 5.3" /><circle cx="18.5" cy="5.5" r="2" /></template>
    <template v-else-if="name === 'tennis'"><circle cx="12" cy="12" r="9.5" /><path d="M4.5 6c3.5 3.2 3.5 8.8 0 12M19.5 6c-3.5 3.2-3.5 8.8 0 12" /></template>
    <template v-else-if="name === 'esport'"><path d="M6 8h12a4 4 0 0 1 4 4v1.5a3.5 3.5 0 0 1-6.3 2.1L14.5 14h-5l-1.2 1.6A3.5 3.5 0 0 1 2 13.5V12a4 4 0 0 1 4-4z" /><path d="M7 10.5v3M5.5 12h3" /><path d="M16 11h.01M18 13h.01" /></template>
    <template v-else-if="name === 'horse'"><path d="M4 20l3-6 1-5 4-4 2-2 1 3 3 2-1 2-3-1-2 3 2 3v5" /><path d="M8 14l-2 6M14 14l2 6" /></template>
    <template v-else-if="name === 'dog'"><path d="M3 12h4l3-3h5l2-4 1 3 3 1-1 2h-3l-2 3v6M10 9l-2 11M6 12l-1 8" /></template>
    <template v-else-if="name === 'trophy'"><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8" /></template>
    <template v-else-if="name === 'timer'"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></template>
    <template v-else-if="name === 'video'"><rect x="2" y="6" width="14" height="12" rx="2" /><path d="M16 10l6-3v10l-6-3z" /></template>
    <template v-else-if="name === 'user'"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></template>
    <template v-else-if="name === 'logout'"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></template>
  </svg>
</template>

<style scoped>
.icon {
  flex-shrink: 0;
  display: inline-block;
  vertical-align: middle;
}
</style>
