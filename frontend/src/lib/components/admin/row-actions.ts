import { buttonVariants } from '$lib/components/ui/button';
import { cn } from '$lib/utils.js';

// Reuse the standard button styles across rows without mounting a component per action.
const icon = buttonVariants({ variant: 'ghost', size: 'icon' });
const small = buttonVariants({ variant: 'ghost', size: 'sm' });
const compact = buttonVariants({ variant: 'ghost', size: 'icon-sm' });

export const rowActions = {
	reset: cn(small, 'rounded-lg text-xs text-muted-foreground @max-sm/admin:has-[>svg]:px-1.5'),
	profile: cn(
		small,
		'rounded-lg text-xs text-teal-700 hover:bg-teal-500/10 hover:text-teal-800 @max-sm/admin:has-[>svg]:px-1.5 dark:text-teal-400 dark:hover:text-teal-300'
	),
	expand: cn(
		compact,
		'text-muted-foreground hover:bg-teal-500/10 hover:text-teal-700 dark:hover:text-teal-400'
	),
	remove: cn(
		icon,
		'rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive'
	),
	rename: cn(
		icon,
		'rounded-lg text-muted-foreground hover:bg-teal-500/10 hover:text-teal-700 dark:hover:text-teal-400'
	)
};
