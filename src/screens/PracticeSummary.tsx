import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { type PracticeResult, resultsByObjective } from '@/practice/practiceSession'
import { pointsText, totalPoints } from '@/scoring/points'
import { countText } from './countText'

/** The end of a session: Points earned, Questions answered, and both by Objective. */
export function PracticeSummary({ results, returnTo }: { results: PracticeResult[]; returnTo: string }) {
  return (
    <Card>
      <CardContent>
        <section aria-labelledby="practice-summary" className="flex flex-col gap-4">
          <h2 id="practice-summary" className="font-heading text-lg font-medium">
            Practice summary
          </h2>
          <ul className="flex flex-wrap gap-2" aria-label="Session totals">
            <li>
              <Badge className="h-6 px-3 text-sm">{pointsText(totalPoints(results))} earned</Badge>
            </li>
            <li>
              <Badge variant="outline" className="h-6 px-3 text-sm">
                {countText(results.length, 'Question')} answered
              </Badge>
            </li>
          </ul>

          {results.length > 0 && (
            <table className="w-full text-left text-sm tabular-nums" aria-label="By Objective">
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 font-medium">
                    Objective
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Questions
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Points
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultsByObjective(results).map(({ objective, questions, pointsEarned, pointsAvailable }) => (
                  <tr key={objective.number} className="border-t">
                    <th scope="row" className="py-2 pr-3 font-normal">
                      {objective.number} {objective.text}
                    </th>
                    <td className="py-2 pr-3">{questions}</td>
                    <td className="py-2">
                      {pointsEarned} of {pointsAvailable}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <Button asChild size="lg" className="self-start">
            <Link to={returnTo}>Done</Link>
          </Button>
        </section>
      </CardContent>
    </Card>
  )
}
