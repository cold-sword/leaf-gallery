import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import { siteName, user } from './lib/session'
import { t } from '@/lib/i18n'

declare module 'vue-router' {
  interface RouteMeta { title?: string; auth?: boolean; guest?: boolean; bare?: boolean }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/photos', component: () => import('./views/PhotosView.vue'), meta: { title: t('我的图片'), auth: true } },
    { path: '/albums', component: () => import('./views/AlbumsView.vue'), meta: { title: t('相册'), auth: true } },
    { path: '/albums/:albumKey', component: () => import('./views/AlbumView.vue'), props: true, meta: { title: t('相册'), auth: true } },
    { path: '/trash', component: () => import('./views/TrashView.vue'), meta: { title: t('最近删除'), auth: true } },
    { path: '/suggestions', component: () => import('./views/SuggestionsView.vue'), meta: { title: t('AI 建议'), auth: true } },
    { path: '/assistant', component: () => import('./views/AssistantView.vue'), meta: { title: t('图库助手'), auth: true, bare: true } },
    { path: '/shares', component: () => import('./views/SharesView.vue'), meta: { title: t('我的分享'), auth: true } },
    { path: '/explore', component: () => import('./views/ExploreView.vue'), meta: { title: t('图片广场') } },
    { path: '/u/:username', component: () => import('./views/ProfileView.vue'), props: true, meta: { title: t('作者主页') } },
    { path: '/u/:username/:publicAlbum', component: () => import('./views/ProfileAlbumView.vue'), props: true, meta: { title: t('公开相册') } },
    { path: '/s/:slug', component: () => import('./views/ShareView.vue'), props: true, meta: { title: t('分享') } },
    { path: '/login', component: () => import('./views/LoginView.vue'), meta: { title: t('登录'), guest: true, bare: true } },
    { path: '/register', component: () => import('./views/RegisterView.vue'), meta: { title: t('注册'), guest: true, bare: true } },
    { path: '/forgot', component: () => import('./views/ForgotView.vue'), meta: { title: t('找回密码'), bare: true } },
    { path: '/:path(.*)*', component: () => import('./views/NotFoundView.vue'), meta: { title: t('找不到页面'), bare: true } },
  ],
  scrollBehavior: (to, from, saved) => saved ?? (to.hash ? { el: to.hash, top: 88 } : to.path === from.path ? undefined : { top: 0 }),
})

router.beforeEach((to) => {
  if (to.meta.auth && !user.value) return { path: '/login', query: { redirect: to.fullPath } }
  if (to.meta.guest && user.value) return '/photos'
})
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - ${siteName.value}` : siteName.value
})
// 刚部署新版本时，旧页面引用的文件已不存在：刷新一次即可
router.onError((e, to) => {
  if (!/dynamically imported module|module script failed|preload/i.test(String(e))) return
  try {
    if (Date.now() - Number(sessionStorage.getItem('reload-at')) < 30_000) return
    sessionStorage.setItem('reload-at', String(Date.now()))
  } catch { return }
  location.assign(to.fullPath)
})
