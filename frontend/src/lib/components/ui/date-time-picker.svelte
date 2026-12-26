<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { Popover as PopoverPrimitive } from 'bits-ui';
	import { formatLocalDateTime, parseLocalDateTime } from '$lib/utils/date-time';
	import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { cn } from '$lib/utils.js';
	import * as Popover from '$lib/components/ui/popover/index.js';

	type DayCell = {
		key: number;
		date: Date;
		label: number;
		inMonth: boolean;
		isSelected: boolean;
		isToday: boolean;
	};

	// Keep local formatters scoped to this picker. A later visit may be
	// in a different time zone. Only create calendar controls on first use.
	const displayFormatter = new Intl.DateTimeFormat(undefined, {
		dateStyle: 'medium',
		timeStyle: 'short'
	});

	function calendarOptions() {
		const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
		const timeOption = (_: unknown, index: number) => String(index).padStart(2, '0');
		return {
			monthFormatter: new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }),
			weekdayLabels: Array.from({ length: 7 }, (_, index) =>
				weekday.format(new Date(2024, 0, index + 1))
			),
			hours: Array.from({ length: 24 }, timeOption),
			minutes: Array.from({ length: 60 }, timeOption)
		};
	}

	const calendar = $derived(calendarOptions());
	let {
		id = undefined,
		label,
		'aria-describedby': describedBy,
		value = $bindable(''),
		placeholder = 'Select date and time',
		invalid = false,
		class: className = ''
	}: {
		id?: string;
		label?: string;
		'aria-describedby'?: string;
		value?: string;
		placeholder?: string;
		invalid?: boolean;
		class?: string;
	} = $props();

	const now = new Date();
	const compact = new MediaQuery('(width < 48rem), (height < 48rem)');
	const landscape = new MediaQuery('(width >= 34rem) and (height < 34rem)');

	let open = $state(false);
	// The desktop popover sets up positioning before it opens. The compact
	// picker only needs its fixed overlay on first use. Retain it through close.
	let activated = $state(false);
	let visibleMonth = $state(startOfMonth(now));
	let hour = $state(String(now.getHours()).padStart(2, '0'));
	let minute = $state(String(now.getMinutes()).padStart(2, '0'));

	const selectedDate = $derived(parseLocalDateTime(value));
	const displayValue = $derived(selectedDate ? displayFormatter.format(selectedDate) : '');
	const calendarDays = $derived.by(() => buildCalendarDays(visibleMonth, selectedDate));

	$effect(() => {
		const parsed = selectedDate;
		if (!parsed) return;

		visibleMonth = startOfMonth(parsed);
		hour = String(parsed.getHours()).padStart(2, '0');
		minute = String(parsed.getMinutes()).padStart(2, '0');
	});

	function startOfMonth(date: Date): Date {
		return new Date(date.getFullYear(), date.getMonth(), 1);
	}

	function startOfWeek(date: Date): Date {
		const day = date.getDay();
		const distance = (day + 6) % 7;
		const start = new Date(date);
		start.setDate(date.getDate() - distance);
		start.setHours(0, 0, 0, 0);
		return start;
	}

	function addDays(date: Date, amount: number): Date {
		const next = new Date(date);
		next.setDate(next.getDate() + amount);
		return next;
	}

	function addMonths(date: Date, amount: number): Date {
		return new Date(date.getFullYear(), date.getMonth() + amount, 1);
	}

	function isSameDay(a: Date | null, b: Date | null): boolean {
		if (!a || !b) return false;
		return (
			a.getFullYear() === b.getFullYear() &&
			a.getMonth() === b.getMonth() &&
			a.getDate() === b.getDate()
		);
	}

	function buildCalendarDays(month: Date, selected: Date | null): DayCell[] {
		const firstVisibleDay = startOfWeek(startOfMonth(month));
		const today = new Date();

		return Array.from({ length: 42 }, (_, index) => {
			const date = addDays(firstVisibleDay, index);
			return {
				key: date.getTime(),
				date,
				label: date.getDate(),
				inMonth: date.getMonth() === month.getMonth(),
				isSelected: isSameDay(date, selected),
				isToday: isSameDay(date, today)
			};
		});
	}

	function updateValue(date: Date) {
		const next = new Date(
			date.getFullYear(),
			date.getMonth(),
			date.getDate(),
			Number(hour),
			Number(minute)
		);
		value = formatLocalDateTime(next);
	}

	function selectDate(date: Date) {
		visibleMonth = startOfMonth(date);
		updateValue(date);
	}

	function setHour(nextHour: string) {
		hour = nextHour;
		if (selectedDate) updateValue(selectedDate);
	}

	function setMinute(nextMinute: string) {
		minute = nextMinute;
		if (selectedDate) updateValue(selectedDate);
	}

	function setNow() {
		const current = new Date();
		hour = String(current.getHours()).padStart(2, '0');
		minute = String(current.getMinutes()).padStart(2, '0');
		visibleMonth = startOfMonth(current);
		value = formatLocalDateTime(current);
	}

	function clearValue() {
		value = '';
	}
</script>

<Popover.Root
	bind:open
	onOpenChange={(isOpen) => {
		if (!isOpen) return;
		activated = true;
		visibleMonth = startOfMonth(selectedDate ?? new Date());
	}}
>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				{id}
				variant="outline"
				class={cn(
					'h-9 w-full justify-between font-normal',
					!selectedDate && 'text-muted-foreground',
					className
				)}
				aria-invalid={invalid}
				aria-label={label ? label + ', ' + (displayValue || placeholder) : undefined}
				aria-describedby={describedBy}
			>
				<span class="truncate">{displayValue || placeholder}</span>
				<CalendarDays class="size-4 opacity-60" />
			</Button>
		{/snippet}
	</Popover.Trigger>

	{#if !compact.current || activated}
		{#if compact.current}
			<PopoverPrimitive.Portal>
				<PopoverPrimitive.Overlay class="fixed inset-0 z-50 bg-black/50" />
				<PopoverPrimitive.ContentStatic
					preventScroll
					aria-label={label || placeholder}
					data-slot="popover-content"
					class="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-2rem)] -translate-1/2 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none {landscape.current
						? 'w-[36rem]'
						: 'w-[22rem]'}"
				>
					{@render picker()}
				</PopoverPrimitive.ContentStatic>
			</PopoverPrimitive.Portal>
		{:else}
			<Popover.Content
				align="start"
				aria-label={label || placeholder}
				collisionPadding={8}
				class="max-h-(--bits-popover-content-available-height) w-[22rem] overflow-y-auto overscroll-contain rounded-xl p-3"
			>
				{@render picker()}
			</Popover.Content>
		{/if}
	{/if}
</Popover.Root>

{#snippet picker()}
	<div class="grid gap-4 {landscape.current ? 'grid-cols-[1fr_12rem] items-center' : ''}">
		<div class="space-y-2">
			<div class="flex items-center justify-between gap-2">
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					onclick={() => (visibleMonth = addMonths(visibleMonth, -1))}
					aria-label="Previous month"
				>
					<ChevronLeft class="size-4" />
				</Button>

				<div class="text-sm font-semibold">{calendar.monthFormatter.format(visibleMonth)}</div>

				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					onclick={() => (visibleMonth = addMonths(visibleMonth, 1))}
					aria-label="Next month"
				>
					<ChevronRight class="size-4" />
				</Button>
			</div>

			<div
				class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase"
			>
				{#each calendar.weekdayLabels as weekday}
					<div class="py-1">{weekday}</div>
				{/each}
			</div>

			<div class="grid grid-cols-7 gap-1">
				{#each calendarDays as day (day.key)}
					<button
						type="button"
						class="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:focus-visible:ring-teal-400 {landscape.current
							? 'h-8'
							: 'h-9'} {day.isSelected
							? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-zinc-950'
							: day.inMonth
								? 'hover:bg-accent hover:text-accent-foreground'
								: 'text-muted-foreground/50 hover:bg-accent/50 hover:text-foreground'} {day.isToday &&
						!day.isSelected
							? 'ring-1 ring-primary/30'
							: ''}"
						onclick={() => selectDate(day.date)}
						aria-pressed={day.isSelected}
						aria-label={displayFormatter.format(
							new Date(
								day.date.getFullYear(),
								day.date.getMonth(),
								day.date.getDate(),
								Number(hour),
								Number(minute)
							)
						)}
					>
						{day.label}
					</button>
				{/each}
			</div>
		</div>
		<div class="space-y-4 {landscape.current ? '' : 'border-t pt-3'}">
			<div>
				<div
					class="mb-2 flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase"
				>
					<Clock3 class="size-3.5" />
					Time
				</div>

				<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
					<select
						class="rounded-md border border-input bg-background px-3 py-2 text-sm font-medium ring-offset-background transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
						value={hour}
						onchange={(event) => setHour((event.currentTarget as HTMLSelectElement).value)}
						aria-label="Hour"
					>
						{#each calendar.hours as option}
							<option value={option}>{option}</option>
						{/each}
					</select>

					<div class="text-sm font-semibold text-muted-foreground">:</div>

					<select
						class="rounded-md border border-input bg-background px-3 py-2 text-sm font-medium ring-offset-background transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
						value={minute}
						onchange={(event) => setMinute((event.currentTarget as HTMLSelectElement).value)}
						aria-label="Minute"
					>
						{#each calendar.minutes as option}
							<option value={option}>{option}</option>
						{/each}
					</select>
				</div>
			</div>

			<div class="flex items-center justify-between gap-2 border-t pt-3">
				<Button type="button" variant="ghost" size="sm" onclick={setNow}>Now</Button>

				<div class="flex items-center gap-2">
					<Button type="button" variant="ghost" size="sm" onclick={clearValue} disabled={!value}>
						Clear
					</Button>
					<Button type="button" size="sm" onclick={() => (open = false)}>Done</Button>
				</div>
			</div>
		</div>
	</div>
{/snippet}
