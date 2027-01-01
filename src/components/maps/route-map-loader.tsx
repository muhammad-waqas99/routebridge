'use client'

import dynamic from 'next/dynamic'

import type { RouteMapEvents } from './route-map'
import type { RouteDetails } from '@/lib/supabase/routes'

const RouteMap = dynamic(() => import('./route-map').then((module) => module.RouteMap), {
  loading: () => <div className="rb-map-loading" />,
  ssr: false,
})

export function RouteMapLoader(
  props: Pick<RouteDetails, 'stops' | 'geometry'> & RouteMapEvents & { fitContainer?: boolean },
) {
  return <RouteMap {...props} />
}
