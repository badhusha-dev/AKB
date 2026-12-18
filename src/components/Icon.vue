<script setup>
defineProps({ name: { type: String, required: true }, size: { type: Number, default: 20 } })
</script>

<template>
  <svg
    v-if="name === 'whatsapp'"
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      fill-rule="evenodd"
      d="M16 1.4A14.4 14.4 0 0 0 3.53 23L1.5 30.6l7.8-2.04A14.4 14.4 0 1 0 16 1.4Zm.02 2.52A11.9 11.9 0 1 1 9.57 25.8l-4.5 1.19 1.18-4.37A11.92 11.92 0 0 1 16.02 3.92Z"
    />
    <path
      d="M12.5 9.45c-.3-.77-.63-.8-1.2-.8h-.84c-.3 0-.79.1-1.22.56-.44.47-1.61 1.59-1.61 3.85s1.65 4.46 1.9 4.77c.22.3 3.2 5.02 7.87 6.55 3.89 1.27 4.69.5 5.53-.29.6-.55 1.28-2.14 1.23-2.97-.02-.34-.24-.51-.54-.67l-3.88-1.82c-.42-.16-.78-.1-1.05.3-.38.56-1.37 1.75-1.66 2.02-.3.28-.57.29-1.06.05a13 13 0 0 1-5.12-4.41c-.35-.52-.05-.79.17-1.07.4-.44.93-1.02 1.29-1.65.2-.36.21-.7.06-1.05Z"
      transform="translate(2 1) scale(.89)"
    />
  </svg>
  <svg
    v-else
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    stroke-width="1.75"
    aria-hidden="true"
  >
    <g v-if="name === 'Shawarma'" transform="rotate(34 12 12)">
      <path
        d="M5 8.5 8.5 21a2 2 0 0 0 2 1h3a2 2 0 0 0 2-1L19 8.5 7.3 15M5 8.5l7 4M5.4 8.7C2 6.5 5.3 3 7.3 4 8 1 12 1 13 3c2.4-2 5 0 4.6 2 3 0 3.4 2.7 1.4 3.5M9 7l1 1m4-2-.6 1.5"
      />
    </g>
    <path
      v-else-if="name === 'Fries'"
      d="M4 10q8 5 16 0l-2.2 11H6.2ZM5.5 10 4 4.5l3-.9L9 11m0-1V2h3.5v9m.5-1 .8-6 3.2.4-.9 6.6M17 7l3-1 1 1-1.5 4"
    />
    <g v-else-if="name === 'delivery'">
      <path d="M2 7h8v6H3zm5 10h7l3-7h-3m3 0 2 6m-9-3h3m3-6h2l1 3h-2M1 4h6m-6 6h3" />
      <circle cx="5" cy="17" r="2.7" />
      <circle cx="19" cy="17" r="2.7" />
    </g>
    <path
      v-else-if="name === 'rays'"
      stroke="none"
      fill="currentColor"
      d="M2 11 6 1l3 1-5.6 10ZM7 14 19 4l2 3-13 8.5ZM9 18l13-2 .2 3.3-13 .4Z"
    />
  </svg>
</template>
