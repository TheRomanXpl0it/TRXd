<script lang="ts">
	import {
		Binary,
		Cpu,
		FingerprintPattern,
		Globe,
		Layers,
		LockKeyhole,
		Puzzle,
		Radar
	} from '@lucide/svelte';
	let { category }: { category: string } = $props();

	function categoryIcon(name: string) {
		switch (name.trim().toLowerCase()) {
			case 'web':
			case 'web security':
				return Globe;
			case 'crypto':
			case 'cryptography':
				return LockKeyhole;
			case 'reverse':
			case 'rev':
			case 'reverse engineering':
			case 'reversing':
				return Binary;
			case 'forensics':
			case 'forensic':
				return FingerprintPattern;
			case 'pwn':
			case 'binary exploitation':
				return Cpu;
			case 'osint':
				return Radar;
			case 'misc':
			case 'miscellaneous':
			case 'logic':
				return Puzzle;
			default:
				return Layers;
		}
	}
	const Icon = $derived(categoryIcon(category));
</script>

<Icon class="size-[1.125rem] shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
