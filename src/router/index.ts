
import { createRouter, createWebHistory } from 'vue-router'
import Home from '../pages/Home.vue'
import PluginsComingSoon from '../pages/PluginsComingSoon.vue'
import NotFound from "@/pages/NotFound.vue";
import Error from "@/pages/Error.vue";
import PluginDetail from '@/pages/PluginDetail.vue';
import Plugins from '@/pages/Plugins.vue';

// Plugin directory — registered after alpha launch
// import Plugins from '../pages/Plugins.vue'
// import PluginDetail from '../pages/PluginDetail.vue'

const routes = [
    { path: '/', name: 'Home', component: Home },
    { path: '/plugins', name: 'Plugins', component: Plugins },
    { path: '/plugins/:user_id/:plugin_id', name: 'PluginDetail', component: PluginDetail },
    { path: '/error', name: 'Error', component: Error },
    { path: '/:pathMatch(.*)*', name: 'NotFound', component: NotFound }
]


const router = createRouter({
    history: createWebHistory(),
    routes
})

export default router
