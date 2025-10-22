
import { createRouter, createWebHistory } from 'vue-router'
import Home from '../pages/Home.vue'
import Plugins from '../pages/Plugins.vue'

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
    }
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

export default router