import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  APP_DESCRIPTION,
  APP_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
} from '../features/home/homeCopy'

function setMeta(selector: string, content: string): void {
  const node = document.querySelector(selector)
  if (node) node.setAttribute('content', content)
}

export function DocumentMeta() {
  const location = useLocation()

  useEffect(() => {
    const isHome = location.pathname === '/'
    document.title = isHome ? HOME_TITLE : APP_TITLE
    setMeta('meta[name="description"]', isHome ? HOME_DESCRIPTION : APP_DESCRIPTION)
  }, [location.pathname])

  return null
}
