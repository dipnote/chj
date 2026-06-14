import { useAuthActions } from "@convex-dev/auth/react"
import { useConvexAuth, useMutation, useQuery } from "convex/react"
import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { api } from "../convex/_generated/api"

const sharedEmail = "site@chj.local"
const bookingPalettes = [
  { bg: "bg-[#e4eef5]", from: "from-[#e4eef5]", to: "to-[#e4eef5]" },
  { bg: "bg-[#e8f2e6]", from: "from-[#e8f2e6]", to: "to-[#e8f2e6]" },
  { bg: "bg-[#f5eadf]", from: "from-[#f5eadf]", to: "to-[#f5eadf]" },
  { bg: "bg-[#f3e8f4]", from: "from-[#f3e8f4]", to: "to-[#f3e8f4]" },
  { bg: "bg-[#e3f2f1]", from: "from-[#e3f2f1]", to: "to-[#e3f2f1]" },
  { bg: "bg-[#f4edf9]", from: "from-[#f4edf9]", to: "to-[#f4edf9]" },
  { bg: "bg-[#eef0df]", from: "from-[#eef0df]", to: "to-[#eef0df]" },
  { bg: "bg-[#f8e8ea]", from: "from-[#f8e8ea]", to: "to-[#f8e8ea]" },
  { bg: "bg-[#e7ecfb]", from: "from-[#e7ecfb]", to: "to-[#e7ecfb]" },
  { bg: "bg-[#f2efe6]", from: "from-[#f2efe6]", to: "to-[#f2efe6]" },
]

type Holiday = {
  date: string
  name: string
}

export default function App() {
  const [path, setPath] = useState(window.location.pathname)
  const { isAuthenticated, isLoading } = useConvexAuth()

  useEffect(() => {
    const syncPath = () => setPath(window.location.pathname)
    window.addEventListener("popstate", syncPath)
    return () => window.removeEventListener("popstate", syncPath)
  }, [])

  useEffect(() => {
    if (isLoading) {
      return
    }

    if (!isAuthenticated && path !== "/login") {
      navigate("/login", setPath)
    }

    if (isAuthenticated && path === "/login") {
      navigate("/", setPath)
    }
  }, [isAuthenticated, isLoading, path])

  if (isLoading) {
    return <main className="min-h-screen bg-white" />
  }

  if (path === "/login") {
    return <LoginPage />
  }

  if (!isAuthenticated) {
    return <main className="min-h-screen bg-white" />
  }

  return <HomePage />
}

function LoginPage() {
  const { signIn } = useAuthActions()
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    const formData = new FormData(event.currentTarget)
    formData.set("email", sharedEmail)

    try {
      formData.set("flow", "signIn")
      await signIn("password", formData)
      navigate("/")
    } catch {
      try {
        formData.set("flow", "signUp")
        await signIn("password", formData)
        navigate("/")
      } catch {
        setError("Incorrect password")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-white p-6 text-stone-700">
      <form
        className="flex w-full max-w-[16rem] flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-7 shadow-sm"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="flex flex-col gap-1">
          <h1 className="text-base font-semibold text-stone-800">Calendar</h1>
          <p className="text-xs text-stone-400">Enter your password to continue</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-stone-500" htmlFor="password">
            Password
          </label>
          <input
            autoComplete="current-password"
            autoFocus
            className="rounded-lg border border-stone-200 bg-stone-50/60 px-3 py-2 text-sm outline-none transition focus:border-[#8aa0ad] focus:bg-white focus:ring-2 focus:ring-[#dbe5ec]"
            id="password"
            name="password"
            required
            type="password"
          />
        </div>
        {error !== null && <p className="text-xs text-rose-600">{error}</p>}
        <button
          className="rounded-lg bg-stone-800 px-3 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-progress disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  )
}

function HomePage() {
  const { signOut } = useAuthActions()
  const [monthDate, setMonthDate] = useState(startOfMonth(new Date()))
  const [rangeStart, setRangeStart] = useState<string | null>(null)
  const [rangeEnd, setRangeEnd] = useState<string | null>(null)
  const [hoverDate, setHoverDate] = useState<string | null>(null)
  const [isDraggingRange, setIsDraggingRange] = useState(false)
  const isDraggingRangeRef = useRef(false)
  const [guestName, setGuestName] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const visibleDates = useMemo(() => getVisibleDates(monthDate), [monthDate])
  const holidaysByDate = useMemo(() => getHolidaysByDate(visibleDates), [visibleDates])
  const stays = useQuery(api.stays.list, {
    endDate: formatDate(visibleDates[visibleDates.length - 1]),
    startDate: formatDate(visibleDates[0]),
  })
  const saveRange = useMutation(api.stays.saveRange)
  const removeStay = useMutation(api.stays.removeStay)
  const todayKey = formatDate(new Date())
  const staysByDate = useMemo(() => {
    const grouped = new Map<string, string[]>()

    for (const stay of stays ?? []) {
      const guests = grouped.get(stay.date) ?? []
      if (!guests.includes(stay.guestName)) {
        guests.push(stay.guestName)
      }
      grouped.set(stay.date, guests)
    }

    return grouped
  }, [stays])
  const guestColors = useMemo(() => {
    const palettes = new Map<string, (typeof bookingPalettes)[number]>()
    const monthStart = formatDate(startOfMonth(monthDate))
    const monthEnd = formatDate(addMonths(monthDate, 1))

    for (const stay of stays ?? []) {
      if (stay.date >= monthStart && stay.date < monthEnd && !palettes.has(stay.guestName)) {
        palettes.set(stay.guestName, bookingPalettes[palettes.size % bookingPalettes.length])
      }
    }

    return palettes
  }, [monthDate, stays])

  useEffect(() => {
    if (!isDraggingRange) {
      return
    }

    const stopDragging = () => stopRangeDrag()
    window.addEventListener("pointerup", stopDragging)
    window.addEventListener("pointercancel", stopDragging)
    return () => {
      window.removeEventListener("pointerup", stopDragging)
      window.removeEventListener("pointercancel", stopDragging)
    }
  }, [isDraggingRange])

  // The committed selection used for saving. A click selects one day; dragging
  // grows the range as the pointer crosses days.
  const selectedRange =
    rangeStart === null || rangeEnd === null ? null : getSelectedRange(rangeStart, rangeEnd)

  // What the calendar highlights. While picking the second day, follow the
  // cursor so the forming range is visible before you click.
  const isPickingEnd = rangeStart !== null && rangeEnd === null
  const highlightRange =
    isPickingEnd && hoverDate !== null ? getSelectedRange(rangeStart, hoverDate) : selectedRange

  function resetSelection() {
    setRangeStart(null)
    setRangeEnd(null)
    setHoverDate(null)
    stopRangeDrag()
    setGuestName("")
  }

  function startRange(date: string) {
    setRangeStart(date)
    setRangeEnd(date)
    setHoverDate(date)
    setIsDraggingRange(true)
    isDraggingRangeRef.current = true
    setGuestName(staysByDate.get(date)?.[0] ?? "")
  }

  function extendRange(date: string) {
    setHoverDate(date)
    if (isDraggingRangeRef.current) {
      setRangeEnd(date)
    }
  }

  function stopRangeDrag() {
    isDraggingRangeRef.current = false
    setIsDraggingRange(false)
  }

  function getDateFromPointer(event: React.PointerEvent<HTMLElement>) {
    const target = document.elementFromPoint(event.clientX, event.clientY)
    return target instanceof HTMLElement
      ? (target.closest<HTMLElement>("[data-date]")?.dataset.date ?? null)
      : null
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selectedRange === null) {
      return
    }

    setIsSaving(true)
    try {
      await saveRange({ ...selectedRange, guestName })
      resetSelection()
    } finally {
      setIsSaving(false)
    }
  }

  async function handleRemove() {
    const guestNameToRemove = guestName.trim()
    if (rangeStart === null || guestNameToRemove === "") {
      return
    }

    setIsSaving(true)
    try {
      await removeStay({ date: rangeStart, guestName: guestNameToRemove })
      resetSelection()
    } finally {
      setIsSaving(false)
    }
  }

  const selectedGuestName = guestName.trim()
  const canRemoveStay =
    rangeStart !== null &&
    selectedGuestName !== "" &&
    (staysByDate.get(rangeStart)?.includes(selectedGuestName) ?? false)

  const hint = "Click one day, or drag across multiple days."

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-5 bg-white px-4 py-6 text-stone-700">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-stone-800">CHJ</h1>
          <p className="text-xs text-stone-500">1463 White Rock Rd, Scottsville, VA 24590</p>
        </div>
        <button
          className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-500 transition hover:bg-white hover:text-stone-700"
          onClick={() => {
            void signOut().then(() => navigate("/login"))
          }}
          type="button"
        >
          Sign out
        </button>
      </header>

      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <button
            aria-label="Previous month"
            className="grid size-8 place-items-center rounded-lg border border-stone-200 text-lg leading-none text-stone-500 transition hover:bg-stone-50 hover:text-stone-700"
            onClick={() => setMonthDate(addMonths(monthDate, -1))}
            type="button"
          >
            ‹
          </button>
          <div className="flex items-center gap-2">
            <strong className="text-sm font-semibold text-stone-800">{formatMonth(monthDate)}</strong>
            <button
              className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-500 transition hover:bg-stone-50 hover:text-stone-700"
              onClick={() => setMonthDate(startOfMonth(new Date()))}
              type="button"
            >
              Today
            </button>
          </div>
          <button
            aria-label="Next month"
            className="grid size-8 place-items-center rounded-lg border border-stone-200 text-lg leading-none text-stone-500 transition hover:bg-stone-50 hover:text-stone-700"
            onClick={() => setMonthDate(addMonths(monthDate, 1))}
            type="button"
          >
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-[10px] font-medium uppercase tracking-wide text-stone-400">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div className="py-1.5" key={day}>
              {day}
            </div>
          ))}
        </div>

        <div
          className="grid touch-none select-none grid-cols-7 gap-px overflow-hidden rounded-lg bg-stone-100"
          onPointerLeave={() => {
            if (!isDraggingRange) {
              setHoverDate(null)
            }
          }}
          onPointerMove={(event) => {
            if (!isDraggingRangeRef.current) {
              return
            }

            const date = getDateFromPointer(event)
            if (date !== null) {
              extendRange(date)
            }
          }}
          onPointerUp={(event) => {
            const date = getDateFromPointer(event)
            if (date !== null) {
              setRangeEnd(date)
            }
            stopRangeDrag()
          }}
        >
          {visibleDates.map((date) => {
            const dateKey = formatDate(date)
            const guests = staysByDate.get(dateKey) ?? []
            const holidays = holidaysByDate.get(dateKey) ?? []
            const isCurrentMonth = date.getMonth() === monthDate.getMonth()
            const isToday = dateKey === todayKey
            const isSelected =
              highlightRange !== null &&
              dateKey >= highlightRange.startDate &&
              dateKey <= highlightRange.endDate
            const guestBackgroundClass = getGuestBackgroundClass(guests, guestColors)
            return (
              <button
                className={classes(
                  "flex h-20 min-w-0 flex-col items-start gap-1 p-1.5 text-left transition-colors",
                  isCurrentMonth || isSelected ? "text-stone-700" : "text-stone-300",
                  isSelected
                    ? "bg-[#d5e7f2]"
                    : (guestBackgroundClass ??
                      (holidays.length > 0 ? "bg-[#fbf3df] hover:bg-[#f8ebcb]" : "bg-white hover:bg-stone-50")),
                )}
                aria-current={isToday ? "date" : undefined}
                data-date={dateKey}
                key={dateKey}
                onPointerDown={(event) => {
                  event.preventDefault()
                  startRange(dateKey)
                }}
                type="button"
              >
                <span
                  className={classes(
                    "flex size-5 items-center justify-center rounded-full text-xs",
                    isSelected ? "font-semibold text-[#37596d]" : "font-medium",
                    isToday ? "ring-1 ring-stone-700 ring-offset-1 ring-offset-white" : false,
                  )}
                >
                  {date.getDate()}
                </span>
                {holidays.length > 0 && (
                  <span className="block max-w-full truncate rounded bg-white/60 px-1 text-[10px] font-semibold leading-4 text-[#8a6128]">
                    {holidays[0]}
                  </span>
                )}
                {guests.length > 0 && (
                  <span className="flex max-w-full flex-col gap-0.5 overflow-hidden">
                    {guests.slice(0, 2).map((guest) => (
                      <span
                        className="block max-w-full truncate rounded bg-white/45 px-1 text-[11px] font-medium text-stone-700"
                        key={guest}
                      >
                        {guest}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <form
        className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
        onSubmit={(event) => void handleSave(event)}
      >
        <label className="text-xs font-medium text-stone-500" htmlFor="guestName">
          Guest name
        </label>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <input
            className="w-full rounded-lg border border-stone-200 bg-stone-50/60 px-3 py-2 text-sm outline-none transition focus:border-[#8aa0ad] focus:bg-white focus:ring-2 focus:ring-[#dbe5ec] disabled:bg-stone-100 disabled:text-stone-400"
            disabled={selectedRange === null}
            id="guestName"
            onChange={(event) => setGuestName(event.target.value)}
            placeholder="Add a name…"
            type="text"
            value={guestName}
          />
          <div className="flex gap-2">
            <button
              className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={selectedRange === null || isSaving}
              type="submit"
            >
              {isSaving ? "Saving…" : "Save"}
            </button>
            {canRemoveStay ? (
              <button
                className="rounded-lg border border-rose-200 px-4 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={isSaving}
                onClick={() => void handleRemove()}
                type="button"
              >
                Remove
              </button>
            ) : (
              <button
                className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-500 transition hover:bg-stone-50 hover:text-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={selectedRange === null || isSaving}
                onClick={resetSelection}
                type="button"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        <p className="text-xs text-stone-400">
          {selectedRange === null ? hint : formatSelectedRange(selectedRange)}
        </p>
      </form>

      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-stone-800">Frequently Asked Questions</h2>
        <div className="mt-3 flex flex-col gap-1 text-sm text-stone-600">
          <p>
            <span className="font-medium text-stone-700">Caretaker:</span> Jamie Pace
          </p>
          <p>
            <span className="font-medium text-stone-700">Phone:</span>{" "}
            <a className="text-stone-700 underline-offset-2 hover:underline" href="tel:14349966699">
              434-996-6699
            </a>
          </p>
          <p>
            <span className="font-medium text-stone-700">Email:</span>{" "}
            <a
              className="text-stone-700 underline-offset-2 hover:underline"
              href="mailto:james.pace7@icloud.com"
            >
              james.pace7@icloud.com
            </a>
          </p>
          <p>
            <span className="font-medium text-stone-700">Key:</span> The key is in the barn.
          </p>
          <p>
            <span className="font-medium text-stone-700">Pool gate:</span> Make sure the pool gate is latched closed.
          </p>
        </div>
      </section>
    </main>
  )
}

function classes(...values: Array<string | false>) {
  return values.filter(Boolean).join(" ")
}

function getGuestBackgroundClass(
  guests: string[],
  guestColors: Map<string, (typeof bookingPalettes)[number]>,
) {
  if (guests.length === 0) {
    return undefined
  }

  const firstColor = guestColors.get(guests[0])
  if (firstColor === undefined) {
    return undefined
  }

  if (guests.length === 1) {
    return firstColor.bg
  }

  const secondColor = guestColors.get(guests[1]) ?? firstColor
  return classes("bg-gradient-to-br", firstColor.from, secondColor.to)
}

function navigate(path: string, setPath?: (path: string) => void) {
  window.history.pushState({}, "", path)
  setPath?.(path)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

function addMonths(date: Date, months: number) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1)
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function getVisibleDates(monthDate: Date) {
  const first = startOfMonth(monthDate)
  const start = new Date(first)
  start.setDate(first.getDate() - first.getDay())

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return date
  })
}

function formatDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function formatMonth(date: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(date)
}

function getHolidaysByDate(visibleDates: Date[]) {
  const holidaysByDate = new Map<string, string[]>()
  const startDate = formatDate(visibleDates[0])
  const endDate = formatDate(visibleDates[visibleDates.length - 1])
  const years = new Set(visibleDates.map((date) => date.getFullYear()))

  for (const year of years) {
    for (const holiday of getFederalHolidays(year)) {
      if (holiday.date < startDate || holiday.date > endDate) {
        continue
      }

      const holidays = holidaysByDate.get(holiday.date) ?? []
      holidays.push(holiday.name)
      holidaysByDate.set(holiday.date, holidays)
    }
  }

  return holidaysByDate
}

function getFederalHolidays(year: number): Holiday[] {
  return [
    { date: formatDate(new Date(year, 0, 1)), name: "New Year's Day" },
    { date: formatDate(nthWeekdayOfMonth(year, 0, 1, 3)), name: "MLK Day" },
    { date: formatDate(nthWeekdayOfMonth(year, 1, 1, 3)), name: "Washington's Birthday" },
    { date: formatDate(lastWeekdayOfMonth(year, 4, 1)), name: "Memorial Day" },
    { date: formatDate(new Date(year, 5, 19)), name: "Juneteenth" },
    { date: formatDate(new Date(year, 6, 4)), name: "Independence Day" },
    { date: formatDate(nthWeekdayOfMonth(year, 8, 1, 1)), name: "Labor Day" },
    { date: formatDate(nthWeekdayOfMonth(year, 9, 1, 2)), name: "Columbus Day" },
    { date: formatDate(new Date(year, 10, 11)), name: "Veterans Day" },
    { date: formatDate(nthWeekdayOfMonth(year, 10, 4, 4)), name: "Thanksgiving" },
    { date: formatDate(new Date(year, 11, 25)), name: "Christmas Day" },
  ]
}

function nthWeekdayOfMonth(year: number, month: number, weekday: number, occurrence: number) {
  const date = new Date(year, month, 1)
  const offset = (weekday - date.getDay() + 7) % 7
  date.setDate(1 + offset + (occurrence - 1) * 7)
  return date
}

function lastWeekdayOfMonth(year: number, month: number, weekday: number) {
  const date = new Date(year, month + 1, 0)
  const offset = (date.getDay() - weekday + 7) % 7
  date.setDate(date.getDate() - offset)
  return date
}

function getSelectedRange(startDate: string | null, endDate: string | null) {
  if (startDate === null || endDate === null) {
    return null
  }

  return startDate <= endDate ? { endDate, startDate } : { endDate: startDate, startDate: endDate }
}

function formatSelectedRange(range: { endDate: string; startDate: string } | null) {
  if (range === null) {
    return "Select a day or drag across multiple days."
  }

  if (range.startDate === range.endDate) {
    return range.startDate
  }

  return `${range.startDate} to ${range.endDate}`
}
