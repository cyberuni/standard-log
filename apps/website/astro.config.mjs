// @ts-check
import starlight from '@astrojs/starlight'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// The pull request preview builds under another base path.
const base = process.env.SITE_BASE ?? '/standard-log/'

export default defineConfig({
	site: 'https://cyberuni.github.io',
	base,
	server: { open: base },
	vite: { plugins: [tailwindcss()] },
	integrations: [
		starlight({
			title: 'standard-log',
			description: 'A logging library with isolated log systems, log levels and pluggable reporters.',
			favicon: '/img/logo.svg',
			logo: {
				light: './src/assets/logo-light.svg',
				dark: './src/assets/logo-dark.svg',
				alt: 'standard-log'
			},
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/cyberuni/standard-log' }],
			customCss: ['./src/styles/global.css'],
			sidebar: [
				{ label: 'Overview', link: '/' },
				{ label: 'API reference', slug: 'reference' },
				{ label: 'Behavior and limits', slug: 'behavior' },
				{
					label: 'Reporter packages',
					items: [{ slug: 'color' }, { slug: 'syslog' }, { slug: 'remote' }]
				}
			]
		})
	]
})
