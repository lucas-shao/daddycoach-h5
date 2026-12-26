import { filterLearningNames, isLearningActivity, isLearningEnabled } from '../app/featureFlags'
import type { ReportDto, WeeklyPlan, WeeklyPlanDay, WeeklyPlanItem } from './types'

function recountDay(day: WeeklyPlanDay, items: WeeklyPlanItem[]): WeeklyPlanDay {
  return {
    ...day,
    items,
    mandatoryCount: items.filter((item) => item.requirementType === 'MANDATORY').length,
    poolCount: items.filter((item) => item.requirementType === 'OPTIONAL_POOL').length,
  }
}

export function filterWeeklyPlan(plan: WeeklyPlan): WeeklyPlan {
  if (isLearningEnabled()) return plan
  return {
    ...plan,
    days: plan.days.map((day) => recountDay(day, day.items.filter((item) => !isLearningActivity(item)))),
  }
}

export function filterReportDto(dto: ReportDto): ReportDto {
  if (isLearningEnabled()) return dto
  const originalMustItems = dto.weeklyPlanSummary?.mustItems
  const filteredMustItems = Array.isArray(originalMustItems) ? filterLearningNames(originalMustItems) : undefined
  const mustItems = filteredMustItems ?? originalMustItems
  const assigned = dto.optionalAssignmentSummary?.assigned
    ? filterLearningNames(dto.optionalAssignmentSummary.assigned)
    : dto.optionalAssignmentSummary?.assigned
  return {
    ...dto,
    mathSummary: null,
    englishSummary: null,
    challengeSummary: null,
    weeklyPlanSummary: dto.weeklyPlanSummary
      ? {
          ...dto.weeklyPlanSummary,
          mustItems,
          mustTotal: filteredMustItems ? filteredMustItems.length : dto.weeklyPlanSummary.mustTotal,
          choiceLabel: dto.weeklyPlanSummary.choiceLabel
            ? filterLearningNames(dto.weeklyPlanSummary.choiceLabel.split(/\s*(?:→|、)\s*/).filter(Boolean)).join(
                dto.weeklyPlanSummary.choiceLabel.includes('→') ? ' → ' : '、',
              )
            : dto.weeklyPlanSummary.choiceLabel,
        }
      : dto.weeklyPlanSummary,
    optionalAssignmentSummary: dto.optionalAssignmentSummary
      ? {
          ...dto.optionalAssignmentSummary,
          assigned,
          fromItem:
            dto.optionalAssignmentSummary.fromItem && isLearningActivity({ name: dto.optionalAssignmentSummary.fromItem })
              ? null
              : dto.optionalAssignmentSummary.fromItem,
          toItem:
            dto.optionalAssignmentSummary.toItem && isLearningActivity({ name: dto.optionalAssignmentSummary.toItem })
              ? null
              : dto.optionalAssignmentSummary.toItem,
        }
      : dto.optionalAssignmentSummary,
    incompleteReasons: (dto.incompleteReasons ?? []).map((reason) => ({
      ...reason,
      items: filterLearningNames(reason.items),
    })),
    activitySummary: (dto.activitySummary ?? []).filter((item) => !isLearningActivity(item)),
  }
}
