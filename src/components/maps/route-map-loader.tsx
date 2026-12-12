'use client'

import dynamic from 'next/dynamic'

import type { RouteDetails } from '@/lib/supabase/routes'

const RouteMap = dynamic(() => import('./route-map').then((module) => module.RouteMap), {
  loading: () => <div className="rb-map-loading" />,
  ssr: false,
})

export function RouteMapLoader({ stops, geometry }: Pick<RouteDetails, 'stops' | 'geometry'>) {
  return <RouteMap stops={stops} geometry={geometry} />
}
