import Image from 'next/image'
import Link from 'next/link'

type BrandProps = {
  href?: string
}

export function Brand({ href = '/' }: BrandProps) {
  return (
    <Link className="brand" href={href}>
      <span className="brand-mark">
        <Image src="/routebridge-logo.svg" alt="" width={34} height={34} priority />
      </span>
      <span className="brand-copy">
        <span className="brand-name">RouteBridge</span>
        <span className="brand-sub">COLLEGE TRANSPORT</span>
      </span>
    </Link>
  )
}
