<script setup lang="ts">
const paths = {
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  bucket: 'M4 6a8 3 0 0 0 16 0 8 3 0 0 0-16 0l1.5 12a6.5 3 0 0 0 13 0L20 6M5 12c3 3 11 3 14 0',
  folder: 'M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  star: 'm12 2.5 3 6.2 6.8 1-4.9 4.8 1.1 6.7-6-3.2-6 3.2 1.1-6.7-4.9-4.8 6.8-1Z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  upload: 'M12 16V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  download: 'M12 3v13M7 11l5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  link: 'm9 15 6-6M7 11l-2 2a4.3 4.3 0 0 0 6 6l2-2m-2-10 2-2a4.3 4.3 0 0 1 6 6l-2 2',
  file: 'M5 3h9l5 5v13H5ZM13 3v6h6M8 13h8M8 17h5',
  image: 'M3 4h18v16H3ZM3 17l5-5 4 4 5-6 4 5M10 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  arrow: 'm9 6 6 6-6 6',
  edit: 'M14 6l4 4M4 20l5-1L21 7l-4-4L5 15Z',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5m-3-13-4 16',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  grid: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z',
  shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8 12l3 3 5-6',
}
defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name]" /></svg>
</template>
