const routes = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'spots', component: () => import('@/pages/SpotsPage.vue'), meta: { title: 'Lernorte' } },
      { path: 'messen', name: 'measure', component: () => import('@/pages/MeasurePage.vue'), meta: { title: 'Messen' } },
      { path: 'ort/:id', name: 'spot', component: () => import('@/pages/SpotDetailPage.vue'), meta: { title: 'Lernort', back: true } },
      { path: 'karte', name: 'map', component: () => import('@/pages/MapPage.vue'), meta: { title: 'Karte' } },
      { path: 'einstellungen', name: 'settings', component: () => import('@/pages/SettingsPage.vue'), meta: { title: 'Einstellungen' } }
    ]
  },
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue')
  }
]

export default routes
