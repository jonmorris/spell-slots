interface SubTabsProps<Id extends string> {
  /** The section's name, already on the bottom bar, so only read aloud here. */
  section: string
  /** Each page's id, its name, and how many things wait there. A word instead of a number is a dot, and what it means. */
  pages: [id: Id, label: string, waiting?: number | string][]
  value: Id
  onChange: (id: Id) => void
}

/** The pages of a section. Always the first thing under the level bar, in every section. */
export function SubTabs<Id extends string>({ section, pages, value, onChange }: SubTabsProps<Id>) {
  return (
    <>
      <h1 className="sr-only">{section}</h1>
      <div className="segments subtabs" role="group" aria-label={section}>
        {pages.map(([id, label, waiting]) => (
          <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
            {label}{typeof waiting === 'string' ? <span className="tab-dot" role="img" aria-label={waiting} /> : waiting ? ` (${waiting})` : ''}
          </button>
        ))}
      </div>
    </>
  )
}
