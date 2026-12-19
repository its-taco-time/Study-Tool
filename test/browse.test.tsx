import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

test('learner browses from Certification to Exam to Domains to Objectives', async () => {
  const { user } = renderApp()

  // Certifications
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))

  // Exams
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))

  // Exam details and its Domains with weightings
  expect(await screen.findByRole('heading', { name: /Example Exam One/ })).toBeInTheDocument()
  expect(screen.getByText('EXM-100')).toBeInTheDocument()
  expect(screen.getByText('40 Questions')).toBeInTheDocument()
  expect(screen.getByText('60 minutes')).toBeInTheDocument()
  expect(screen.getByText('Pass mark 650 (scale 100–900)')).toBeInTheDocument()

  const widgets = screen.getByRole('link', { name: /Widgets/ })
  expect(within(widgets).getByText('1.0')).toBeInTheDocument()
  expect(within(widgets).getByText('60%')).toBeInTheDocument()
  const gadgets = screen.getByRole('link', { name: /Gadgets/ })
  expect(within(gadgets).getByText('40%')).toBeInTheDocument()

  // A Domain's Objectives, with official numbers and wording
  await user.click(widgets)
  expect(await screen.findByRole('heading', { name: /Widgets/ })).toBeInTheDocument()
  const objectives = within(screen.getByRole('list', { name: 'Objectives' })).getAllByRole('listitem')
  expect(objectives).toHaveLength(2)
  expect(within(objectives[0]!).getByText('1.1')).toBeInTheDocument()
  expect(within(objectives[0]!).getByText('Explain how widgets work')).toBeInTheDocument()
  expect(within(objectives[1]!).getByText('1.2')).toBeInTheDocument()
  expect(within(objectives[1]!).getByText('Given a scenario, install a widget')).toBeInTheDocument()
  expect(screen.queryByText('Compare and contrast gadgets')).not.toBeInTheDocument()

  // Back up the hierarchy through the breadcrumb
  await user.click(screen.getByRole('link', { name: 'Example Exam One' }))
  expect(await screen.findByRole('link', { name: /Gadgets/ })).toBeInTheDocument()
})
