import { forwardRef, type SelectHTMLAttributes } from 'react'
import { Select } from '../ui/Field'
import { useCategories, useLocalities } from '../../hooks/useReference'
import { RISK_LABEL } from '../../lib/status'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean; placeholder?: string }

export const CategorySelect = forwardRef<HTMLSelectElement, SelectProps & { allowGroups?: boolean }>(function CategorySelect(
  { placeholder = 'Choose a service', allowGroups = false, ...rest }, ref,
) {
  const { groups } = useCategories()
  return (
    <Select ref={ref} {...rest}>
      <option value="">{placeholder}</option>
      {groups.map(({ group, services }) =>
        allowGroups ? (
          [
            <option key={group.id} value={group.id}>{group.name} (all)</option>,
            ...services.map((s) => <option key={s.id} value={s.id}>{'  '}{s.name}</option>),
          ]
        ) : (
          <optgroup key={group.id} label={group.name}>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}{s.risk_level !== 'standard' ? ` — ${RISK_LABEL[s.risk_level]}` : ''}
              </option>
            ))}
          </optgroup>
        ),
      )}
    </Select>
  )
})

export const AreaSelect = forwardRef<HTMLSelectElement, SelectProps>(function AreaSelect({ placeholder = 'Choose an area', ...rest }, ref) {
  const { all } = useLocalities()
  return (
    <Select ref={ref} {...rest}>
      <option value="">{placeholder}</option>
      {all.map((l) => <option key={l.name} value={l.name}>{l.name}, {l.city}</option>)}
    </Select>
  )
})
