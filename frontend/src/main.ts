import { mount } from 'svelte'
import '@tabler/icons-webfont/dist/tabler-icons.min.css'
import 'simple-notify/dist/simple-notify.css'
import './app.css'
import App from './App.svelte'

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
