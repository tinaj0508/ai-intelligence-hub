import config from '../../site.config.json'

export interface SiteConfig {
  name: string
  short_name: string
  tagline: string
  description: string
  language: string
  timezone: string
  repository_url: string | null
  default_theme: 'dark' | 'light'
  daily_brief_max_items: number
}

/** Single place the site name and other branding come from. Edit site.config.json to change. */
export const site = config as SiteConfig
