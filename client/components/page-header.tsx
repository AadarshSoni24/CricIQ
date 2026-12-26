type Props = {
  title: string
  description: string
}

export function PageHeader({ title, description }: Props) {
  return (
    <header className="space-y-2">
      <h1 className="type-page-title text-foreground">{title}</h1>
      <p className="max-w-[65ch] text-[0.9375rem] leading-[1.55] text-muted-foreground">
        {description}
      </p>
    </header>
  )
}
