import { createApp } from 'vue'
import './style.css'
import App from './App.vue'

import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import "vuetify/styles/main.css"
import '@mdi/font/css/materialdesignicons.css'
import { createPinia } from 'pinia'

const vuetify = createVuetify({
    components,
    directives,
    theme: {
        defaultTheme: 'system',
        themes: {
            light: { dark: false, colors: { primary: '#2e5bff', surface: '#ffffff', background: '#f6f7f9' } },
            dark: { dark: true, colors: { primary: '#6d8bff', surface: '#12151c', background: '#0b0d12' } },
        },
    },
    icons: {
        defaultSet: 'mdi',
    },
})

const app = createApp(App);

app.use(vuetify);
app.use(createPinia());

app.mount('#app');
