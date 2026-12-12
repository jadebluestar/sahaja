import { Car, GraduationCap, House, ShoppingBasket, Store, Wrench, Shapes, type LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  house: House, wrench: Wrench, 'shopping-basket': ShoppingBasket, 'graduation-cap': GraduationCap, store: Store, car: Car,
}

export function CategoryIcon({ name, className = 'size-5' }: { name: string | null | undefined; className?: string }) {
  const Icon = (name && ICONS[name]) || Shapes
  return <Icon className={className} aria-hidden />
}
