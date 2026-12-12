'use client'

import dynamic from 'next/dynamic'

import type { RouteDetails } from '@/lib/supabase/routes'

const RouteMap = dynamic(() => import('./route-map').then((module) => module.RouteMap), {
  loading: () => <div className="min-h-80 border border-slate-200 bg-slate-50" />,
  ssr: false,
})

export function RouteMapLoader({ stops, geometry }: Pick<RouteDetails, 'stops' | 'geometry'>) {
  return <RouteMap stops={stops} geometry={geometry} />
}
