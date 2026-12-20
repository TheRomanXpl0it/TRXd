<script lang="ts">
	import { siteContent } from '$lib/site-content';

	let { team = false }: { team?: boolean } = $props();
</script>

<!-- The full arch frames the desktop form. The mobile crop keeps the skyline. -->
<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 420 560"
	preserveAspectRatio="xMidYMid slice"
	aria-hidden="true"
	focusable="false"
	class="absolute inset-0 size-full"
>
	<defs>
		<linearGradient id="entry-sky" x2="0" y2="1">
			<stop stop-color="#03191f" />
			<stop offset=".31" stop-color="#075055" />
			<stop offset=".57" stop-color="#14b498" />
			<stop offset=".72" stop-color="#92e5b3" />
		</linearGradient>
		<radialGradient id="entry-glow">
			<stop stop-color="#eaffcc" stop-opacity=".85" />
			<stop offset=".42" stop-color="#74f6c6" stop-opacity=".48" />
			<stop offset="1" stop-color="#39d3ba" stop-opacity="0" />
		</radialGradient>
		<linearGradient id="entry-sun" x2="0" y2="1">
			<stop stop-color="#ffffde" />
			<stop offset="1" stop-color="#aeffcb" />
		</linearGradient>
		<linearGradient id="entry-arch" x2="0" y2="1">
			<stop stop-color="#040f16" />
			<stop offset=".55" stop-color="#0b2932" />
			<stop offset="1" stop-color="#06131c" />
		</linearGradient>
		<linearGradient id="entry-stairs" x2="0" y2="1">
			<stop stop-color="#208f7e" />
			<stop offset="1" stop-color="#0a222c" />
		</linearGradient>
		<pattern id="entry-windows" width="13" height="11" patternUnits="userSpaceOnUse">
			<path d="M1 1h2v4H1zM7 1h2v4H7z" fill="#95f9cd" opacity=".53" />
		</pattern>
		<pattern id="entry-stones" width="94" height="54" patternUnits="userSpaceOnUse">
			<path d="M0 0h94M0 27h94M19 0v27m47 0v27" fill="none" stroke="#010d14" stroke-width="2" />
		</pattern>
		<path id="entry-star" d="M0-5 1-1 5 0 1 1 0 5-1 1-5 0-1-1Z" fill="#e1fff0" />
		<g id="entry-tree" fill="#073b3e">
			<path d="M0 0q-10 -2 -5 -24l1 -9 4 -14 3 12 3 12Q11 -3 0 0" />
			<path d="M-1 -5h2v12h-2z" />
		</g>
		<g id="entry-temple">
			<path
				d="M-4 0 23 -15 50 0v3H-4zM-1 33h48v5H-1zM1 3h6v30H1zm10 0h5v30h-5zm10 0h5v30h-5zm10 0h5v30h-5zm10 0h5v30h-5z"
			/>
			<path d="M-4 0 23 -15 50 0M-4 2h54" stroke="#6de6ba" stroke-width="1" fill="none" />
		</g>
		<g id="entry-span">
			<path d="M0 0H44V80H40V28a18 18 0 0 0-36 0V80H0Z" fill="#075558" />
			<path d="M0 2h44" stroke="#65d2a4" />
			<path
				d="M2 28a20 20 0 0 1 40 0M0 30h7m30 0h7"
				stroke="#0a414b"
				stroke-width="3"
				fill="none"
			/>
		</g>
		<g id="entry-column">
			<path fill="#071720" d="M0 192H64V464H0Z" />
			<path fill="#0b2a32" d="M7 193H55V456H7Z" />
			<path fill="#12434a" d="M55 193H64V456H55Z" />
			<path fill="#34766b" d="M62 197H64V397H62Z" />
			<path stroke="#081e29" stroke-width="5" d="M14 203V419M26 203V419M38 203V419M50 203V419" />
			<path fill="#06151e" d="M0 169H77V180H72V190L64 197H0ZM0 408H71V417H79V427H86V497H0Z" />
			<path
				fill="#165057"
				d="M0 179H77L72 183H0ZM0 189H72L67 193H0ZM0 408H71V411H0ZM0 417H79V421H0Z"
			/>
			<path
				fill="#39a290"
				d="M61 170H77V179H72V189H69V180H63ZM65 408H71V417H79V427H86V430H77V420H67Z"
			/>
		</g>
		<g id="entry-banner">
			<path d="M0 0V178" stroke="#06272e" stroke-width="3" />
			<path d="M0 0l-3 -7 3 -6 3 6Z" fill="#50bda4" />
			<path d="M-7 1H47" stroke="#09232c" stroke-width="3" />
			<path d="M5 2H42V76L23 92 5 76Z" fill="#092932" />
			<path d="M9 3H38V74L23 86 9 74Z" fill="none" stroke="#2e8877" />
			<image href={$siteContent.brand.logo} x="11" y="24" width="26" height="26" />
		</g>
		<g id="entry-player">
			<path
				fill="#04131c"
				d="M-9 0 -7 -12 -15 -10 -11 -37 -5 -43 -6 -49 -4 -55 0 -57 5 -55 7 -50 6 -43 13 -37 18 -15 29 -6 10 -10 8 -14 10 0H5L0 -16 -4 0Z"
			/>
			<path
				d="M-13 -13 -10 -37 -3 -42 6 -42 11 -37 16 -18 25 -9 1 -13 -5 -11 -7 -25Z"
				fill="#0a4546"
			/>
			<path d="M-5 -41 6 -42 13 -37 18 -17 29 -6 21 -10 12 -23 5 -37Z" fill="#187363" />
			<path
				d="M-9 -36 -5 -42 7 -42 13 -37M-5 -51 -3 -55 0 -57 5 -54"
				stroke="#58c9a1"
				fill="none"
			/>
		</g>
	</defs>

	<!-- Evening sky -->
	<path fill="url(#entry-sky)" d="M0 0h420v560H0z" />
	<circle cx="210" cy="266" r="205" fill="url(#entry-glow)" />
	<g class="stars">
		<use href="#entry-star" x="125" y="153" />
		<use href="#entry-star" x="240" y="113" />
		<use href="#entry-star" x="303" y="193" />
		<path
			stroke="#ccfff0"
			stroke-linecap="round"
			stroke-width="2"
			d="M97 183h.1M158 128h.1M267 184h.1M284 150h.1M212 140h.1M133 207h.1M234 171h.1M178 86h.1M332 232h.1"
		/>
	</g>
	<g opacity=".6" stroke="#bafbdd">
		<path d="M140 183l55-42M276 146l32-25" />
		<path d="M141 183l9-7M276 146l6-4" stroke-width="2" />
	</g>
	<circle class="sun" cx="210" cy="256" r="74" fill="url(#entry-sun)" />
	<g fill="#a2f5d6">
		<path opacity=".36" d="M74 209h33l10-6h36l7 6h24l10 3H74ZM276 238h34l16-10h43v13H250Z" />
		<path opacity=".8" d="M106 253h54l8-5h19l9 5h8l6 2H106ZM67 262h88v2H67ZM255 219h53v2h-53Z" />
	</g>
	<path
		class="birds"
		d="M204 224l7 1 3 3 4-6 7-2-6 4-5 7-5-5ZM230 213l6 1 2 2 5-5 4-1-6 4-3 5-3-3ZM226 239l5 2 5-4-5 6Z"
		fill="#18655d"
	/>

	<!-- Hills, tiled roofs and the aqueduct -->
	<path
		fill="#53c6a9"
		d="M0 238 75 228 121 260 155 271 192 302 233 283 245 288 311 243 337 252 377 235 420 240V397H0Z"
	/>
	<path
		fill="#22a991"
		d="M0 269 120 284 138 278 175 287 198 308 229 304 287 280 333 286 407 258 420 270V416H0Z"
	/>
	<path
		fill="#108178"
		d="M25 295 91 291 102 282H121V273H131V278H145V286H153V292H169V287H180V297H188V300H199V314H236V306H249V297H257V289H268V299H278V279H285V286H327V284H382V368H25Z"
	/>
	<path fill="url(#entry-windows)" d="M120 293H164V314H120ZM263 305H323V333H263Z" />
	<use href="#entry-temple" transform="translate(270 269) scale(.8)" fill="#096967" />
	<path d="M0 345 74 317 146 328 203 323 317 289 420 294V450H0Z" fill="#09726b" />
	<g transform="translate(141 313) rotate(-5)">
		{#each [0, 44, 88, 132, 176] as x}
			<use href="#entry-span" {x} />
		{/each}
	</g>
	<path fill="#05464c" d="M0 264 100 298H145L183 338 222 365 253 369 343 317 420 294V446H0Z" />
	<use href="#entry-temple" x="96" y="267" fill="#075056" />
	<use href="#entry-tree" transform="translate(164 327) scale(.67)" />
	<use href="#entry-tree" transform="translate(314 324) scale(1.05)" />
	<use href="#entry-tree" transform="translate(328 320) scale(.76)" />
	<path
		d="M0 291 59 288 113 311 168 343 190 368 280 363 303 345 333 332 380 309 420 294V560H0Z"
		fill="#052c34"
	/>
	<path
		d="M0 348 116 327 133 346 164 360 206 406 233 387 296 358 340 353 420 310V560H0Z"
		fill="#081e28"
	/>
	<use href="#entry-tree" transform="translate(134 353) scale(1.26)" />
	<use href="#entry-tree" transform="translate(148 364) scale(.77)" />
	<use href="#entry-tree" transform="translate(277 373) scale(1.02)" />
	<use href="#entry-tree" transform="translate(291 361) scale(1.52)" />

	<!-- The arch and its two standards -->
	<path
		fill="url(#entry-arch)"
		d="M0 0H420V560H0ZM60 453H360V213A150 149 0 0 0 60 213Z"
		fill-rule="evenodd"
	/>
	<path fill="url(#entry-stones)" d="M0 0H420V159H400A198 198 0 0 0 20 159H0Z" />
	<path d="M25 204a185 185 0 0 1 370 0" fill="none" stroke="#0a202b" stroke-width="38" />
	<g stroke="#06161f" stroke-width="2">
		{#each Array(15) as _, i}
			<path
				d="M191 15H229L226 48H194Z"
				transform="rotate({(i - 7) * 12} 210 206)"
				fill={i % 3 === 0 ? '#10333a' : '#0b2932'}
			/>
		{/each}
	</g>
	<path d="M51 211a159 159 0 0 1 318 0" fill="none" stroke="#15404a" stroke-width="17" />
	<path d="M60 213a150 149 0 0 1 300 0" fill="none" stroke="#297265" stroke-width="4" />
	<path d="M188 11h44l-9 58h-26z" fill="#20515a" stroke="#061b24" stroke-width="2" />
	<path d="m210 22 7 12-7 16-7-16Z" fill="#43a492" />
	<use href="#entry-column" />
	<use href="#entry-column" transform="translate(420) scale(-1 1)" />

	<!-- The landing and the steps leading up to it -->
	<g class="landing">
		<path d="M0 472 140 380H280L420 472V560H0Z" fill="#030f18" />
		<path d="M135 380H285L420 559H0Z" fill="url(#entry-stairs)" />
		<path
			fill="#04151f"
			d="M130 384H290V388H130ZM121 392H299V398H121ZM112 404H308V411H112ZM100 419H320V428H100ZM84 438H336V449H84ZM60 462H360V477H60ZM37 494H383V515H37ZM0 535H420V560H0Z"
		/>
		<path d="M156 380H264" stroke="#88e3b2" stroke-width="2" />
		<path d="M0 426H85L147 374H160L22 560H0ZM420 426H335L273 374H260L398 560H420Z" fill="#051019" />
		<path d="M0 426H85L147 374H160L58 474H0ZM420 426H335L273 374H260L362 474H420Z" fill="#0d3640" />
		<path
			d="M0 426H85L147 374H160L58 474M420 426H335L273 374H260L362 474"
			fill="none"
			stroke="#21746a"
			stroke-width="2"
		/>
		<path d="M111 498H143L100 560H63ZM273 490H285L335 560H322Z" fill="#06141e" opacity=".5" />
		<g class="players">
			{#if team}
				<use href="#entry-player" transform="translate(174 380) scale(.76)" />
				<use href="#entry-player" transform="translate(246 380) scale(-.84 .84)" />
			{/if}
			<use href="#entry-player" x="209" y="380" />
		</g>
	</g>
	<!-- Tint the scenery, keeping uploaded logos in their original colors. -->
	<rect class="brand-tint" width="420" height="560" />
	<g class="standards">
		<use href="#entry-banner" x="77" y="180" />
		<use href="#entry-banner" x="297" y="180" />
	</g>
</svg>

<style>
	.brand-tint {
		display: none;
	}

	:global([data-brand-colors]) .brand-tint {
		display: block;
		fill: var(--brand-primary);
		mix-blend-mode: color;
		opacity: 0.9;
	}

	@media (width < 48rem) {
		.sun {
			transform: translate(210px, 268px) scale(0.63) translate(-210px, -256px);
		}
		.birds {
			transform: translate(-13px, 22px);
		}
		.standards {
			transform: translateY(47px);
		}
		.landing {
			transform: translateY(-49px);
		}
		.players {
			transform: translate(210px, 380px) scale(0.68) translate(-210px, -380px);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.stars {
			animation: twinkle 5s ease-in-out infinite alternate;
		}
	}
	@keyframes twinkle {
		from {
			opacity: 0.48;
		}
		to {
			opacity: 1;
		}
	}
</style>
