import type {ComponentProps} from 'react'
import {Slot} from '@radix-ui/react-slot'
import {cva,type VariantProps} from 'class-variance-authority'
import {clsx,type ClassValue} from 'clsx'
import {twMerge} from 'tailwind-merge'

function cn(...values:ClassValue[]){return twMerge(clsx(values))}
const buttonVariants=cva('inline-flex items-center justify-center rounded-lg text-sm font-medium px-4 py-2.5 focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:pointer-events-none disabled:opacity-50',{
  variants:{variant:{default:'bg-indigo-700 text-white hover:bg-indigo-800',outline:'border border-slate-300 bg-white text-slate-800'}},
  defaultVariants:{variant:'default'}
})
export function Button({className,variant,asChild=false,...props}:ComponentProps<'button'>&VariantProps<typeof buttonVariants>&{asChild?:boolean}){
  const Comp=asChild?Slot:'button'
  return <Comp data-slot="button" className={cn(buttonVariants({variant}),className)} {...props}/>
}
const badgeVariants=cva('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium normal-case tracking-normal',{
  variants:{variant:{danger:'bg-rose-50 text-rose-800',warning:'bg-amber-50 text-amber-900',muted:'bg-slate-100 text-slate-700'}}
})
export function Badge({className,variant,...props}:ComponentProps<'span'>&VariantProps<typeof badgeVariants>){
  return <span data-slot="badge" className={cn(badgeVariants({variant}),className)} {...props}/>
}
