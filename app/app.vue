<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'

const SITE_NAME = 'Історія України НМТ'
const SITE_DESCRIPTION = 'Тренування з реальними завданнями НМТ 2026 з історії України: тест на час, результати та історія спроб.'

const route = useRoute()

// Pages set `title` in definePageMeta; the template adds the site name, or shows it alone without one
useHead({
  title: (): string | undefined => route.meta.title,
  titleTemplate: (pageTitle?: string): string => (pageTitle ? `${pageTitle} · ${SITE_NAME}` : SITE_NAME),
})

useSeoMeta({
  description: SITE_DESCRIPTION,
  ogTitle: SITE_NAME,
  ogDescription: SITE_DESCRIPTION,
  ogType: 'website',
})
</script>
