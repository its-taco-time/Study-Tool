import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Certification, Exam } from '@/content/library'
import { paths } from './paths'
import type { PracticeLinkState } from './PracticeScreen'

/** Lets the learner start Practice on the whole Exam, or on the Domains and Objectives they tick. */
export function PracticeScopePicker({ certification, exam }: { certification: Certification; exam: Exam }) {
  const navigate = useNavigate()
  const [domains, setDomains] = useState<string[]>([])
  const [objectives, setObjectives] = useState<string[]>([])
  const returnHere: PracticeLinkState = { returnTo: paths.exam(certification, exam) }

  const toggle = (list: string[], set: (list: string[]) => void, number: string, on: boolean) =>
    set(on ? [...list, number] : list.filter((n) => n !== number))

  return (
    <section aria-labelledby="practice-heading" className="flex flex-col gap-3">
      <h2 id="practice-heading" className="font-heading text-lg font-medium">
        Practice
      </h2>
      <Card>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              void navigate(paths.practice(certification, exam, { domains, objectives }), { state: returnHere })
            }}
          >
            <Button asChild className="self-start">
              <Link to={paths.practice(certification, exam)} state={returnHere}>
                Practise the whole Exam
              </Link>
            </Button>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-sm font-medium">Or choose Domains and Objectives</legend>
              {exam.domains.map((domain) => {
                const domainChosen = domains.includes(domain.number)
                return (
                  <div key={domain.number} className="flex flex-col gap-2">
                    <ScopeCheckbox
                      label={`${domain.number} ${domain.name}`}
                      checked={domainChosen}
                      disabled={!domain.objectives.some((objective) => objective.questions.length > 0)}
                      onChange={(on) => toggle(domains, setDomains, domain.number, on)}
                    />
                    <div className="flex flex-col gap-2 pl-7">
                      {domain.objectives.map((objective) => (
                        <ScopeCheckbox
                          key={objective.number}
                          label={`${objective.number} ${objective.text}`}
                          // A chosen Domain already covers all its Objectives.
                          checked={domainChosen || objectives.includes(objective.number)}
                          disabled={domainChosen || objective.questions.length === 0}
                          onChange={(on) => toggle(objectives, setObjectives, objective.number, on)}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </fieldset>

            <Button
              type="submit"
              variant="outline"
              className="self-start"
              disabled={domains.length + objectives.length === 0}
            >
              Practise chosen
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  )
}

function ScopeCheckbox({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm has-disabled:cursor-default has-disabled:text-muted-foreground">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
      <span>{label}</span>
    </label>
  )
}
