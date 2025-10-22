
import { createRouter, createWebHistory } from 'vue-router'
import Home from '../pages/Home.vue'
import Plugins from '../pages/Plugins.vue'
import PluginDetail from '../pages/PluginDetail.vue'

const routes = [
    {
        path: '/',
        name: 'Home',
        component: Home
    },
    {
        path: '/plugins',
        name: 'Plugins',
        component: Plugins
    },
    {
        path: '/plugins/:user_id/:plugin_id',
        name: 'PluginDetail',
        component: PluginDetail
    }
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

export default router