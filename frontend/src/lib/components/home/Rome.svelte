<script lang="ts">
	// Each bay starts at ground level. Narrower bays at both ends give the
	// amphitheatre its curved facade without repeating the arch geometry.
	const bays = [
		// x, ground, width, storey height, storeys, sun exposure
		[65, 179, 4, 23, 4, 0],
		[69, 182, 6, 25, 4, 0],
		[75, 185, 9, 27, 4, 0],
		[84, 187, 12, 29, 4, 0],
		[96, 190, 16, 31, 4, 1],
		[112, 193, 19, 33, 4, 1],
		[131, 195, 22, 35, 4, 1],
		[153, 196, 23, 36, 4, 2],
		[176, 196, 23, 36, 4, 2],
		[199, 195, 22, 35, 3, 3],
		[221, 193, 20, 33, 2, 3],
		[241, 190, 17, 31, 2, 4],
		[258, 187, 14, 29, 2, 4],
		[272, 185, 10, 27, 2, 4],
		[282, 182, 7, 25, 2, 4],
		[289, 179, 5, 23, 2, 4]
	];

	// Stack a bay's storeys into one path per paint layer. Each SVG use
	// then clones one set of paths per bay instead of one per floor.
	function tiers(count: number, draw: (y: number) => string) {
		return Array.from({ length: count }, (_, i) => draw(i * 32)).join('');
	}
</script>

<svg viewBox="0 0 352 224" aria-hidden="true" focusable="false" shape-rendering="crispEdges">
	<defs>
		<radialGradient id="rome-haze">
			<stop stop-color="#ffbe72" stop-opacity=".85" />
			<stop offset=".45" stop-color="var(--glow)" stop-opacity=".58" />
			<stop offset="1" stop-color="var(--glow)" stop-opacity="0" />
		</radialGradient>
		<linearGradient id="rome-sun" x2="0" y2="1">
			<stop stop-color="#fff5aa" />
			<stop offset=".65" stop-color="#ffac59" />
			<stop offset="1" stop-color="#ff6650" />
		</linearGradient>
		<path id="rome-star" d="M0-3h1v3h3v1H1v3H0V1h-3V0h3z" />
		<path id="rome-cloud" d="M0 10h8V8h9V6h5V3h5V1h11v2h6v4h9v2h10v2H0zm17 4h26v1H17z" />
		<path id="rome-bird" d="M0 0h3v1h2v2h1V1h2V0h3v1H9v2H7v2H4V3H2V1H0z" />
		{#each [2, 3] as count}
			<g id="rome-arch-{count}">
				<rect width="22.2" height={32 * count} fill="currentColor" />
				<!-- Cornice, voussoirs and recessed arch -->
				<path
					fill="var(--shade)"
					d={tiers(
						count,
						(y) =>
							`M0 ${y + 2}h22v3H0zm1 14h21v2H1zM4 ${y + 31}V${y + 13}h1v-3h2V${y + 8}h3V${y + 7}h5v1h3v2h2v3h1v18z`
					)}
				/>
				<path
					fill="var(--arch)"
					d={tiers(count, (y) => `M5 ${y + 31}V${y + 14}h1v-3h2v-1h2V${y + 9}h5v1h2v2h1v2h1v17z`)}
				/>
				<path
					fill="var(--edge)"
					d={tiers(
						count,
						(y) => `M19 ${y + 30}V${y + 13}h-1v-2h-1V${y + 9}h2v2h1v2h1v17zM10 ${y + 6}h4v2h-4z`
					)}
				/>
				<path fill="currentColor" d={tiers(count, (y) => `M0 ${y + 14}h5v3H4v11h1v3H0z`)} />
				<path
					fill="var(--edge)"
					d={tiers(
						count,
						(y) => `M0 ${y}h22v1H0zm3 6h1v8H3zm0 11h1v11H3zm-1-3h4v1H2zm-1 14h4v1H1z`
					)}
				/>
				<path
					fill="var(--shade)"
					d={tiers(count, (y) => `M0 ${y + 5}h2v9H0zm0 12h1v11H0zm0 13h22v2H0zM6 ${y + 6}h2v1H6z`)}
				/>
				<path
					fill="var(--arch)"
					opacity=".55"
					d={tiers(count, (y) => `M0 ${y + 3}h22v1H0zM4 ${y + 18}h1v10H4z`)}
				/>
			</g>
		{/each}
		<g id="rome-attic">
			<rect width="22.2" height="24" fill="currentColor" />
			<path fill="var(--shade)" d="M0 1h22v4H0zm0 5h2v15H0zm0 15h22v3H0zM8 8h9v10H8zM1 0h4v2H1z" />
			<path fill="var(--arch)" d="M9 9h6v8H9zM3 3h3v4H3zm9 0h3v3h-3zm7 0h3v4h-3z" />
			<path fill="var(--edge)" d="M0 0h22v1H0zm3 6h1v15H3zm12 3h1v8h-1zm-6 8h7v1H9zM0 20h22v1H0z" />
		</g>
		<path id="rome-lamp" fill="#ffb258" d="M7 29v-8h1v-3h1v11zm3 0v-3h2v3z" />
		<path
			id="rome-pine"
			d="M19 51V24l-7-8H6v-2H1V9h3V6h6V3h5V2h13v2h7v3h5v6h-4v2h-7l-7 9v27zm2-30 4-6h-9z"
			fill-rule="evenodd"
		/>
		<path id="rome-cypress" d="M5 0h1v5h1v5h1v6h1v7h1v14H9v6H6v8H4v-8H2v-6H1V23h1v-7h1v-6h1V5h1z" />
	</defs>
	<g>
		<ellipse cx="225" cy="106" rx="152" ry="127" fill="url(#rome-haze)" />
		<g fill="var(--speck)">
			<path
				d="M56 31h1v1h-1zm26 33h2v2h-2zm41-38h1v1h-1zm22 10h1v1h-1zm54-21h1v1h-1zm59 4h2v2h-2zm24 27h1v1h-1zm27-22h1v1h-1zM39 107h1v1h-1zM98 17h1v1h-1zm220 75h2v2h-2zm-15-23h1v1h-1z"
			/>
			<use href="#rome-star" x="108" y="46" />
			<use href="#rome-star" x="242" y="26" />
			<use href="#rome-star" x="315" y="61" />
		</g>

		<!-- Stepped sunset and thin bands of cloud -->
		<path
			fill="url(#rome-sun)"
			d="M215 38h26v2h8v3h6v3h5v4h5v4h4v5h4v5h3v6h3v7h2v8h2v13H173V85h2v-8h2v-7h3v-6h3v-5h4v-5h4v-4h5v-4h5v-3h6v-3h8zm-42 61h110v6H173zm1 8h108v5H174zm3 8h102v4H177zm5 8h92v3h-92zm7 7h78v2h-78z"
		/>
		<g class="clouds" fill="var(--cloud)">
			<use href="#rome-cloud" x="252" y="73" />
			<use href="#rome-cloud" x="40" y="73" />
			<use href="#rome-cloud" transform="translate(134 31) scale(-.72 .65)" />
			<path d="M268 88h68v2h-68zm-30-10h35v1h-35zm-191 19h27v1H47zm256 4h39v2h-39z" />
		</g>
		<g fill="var(--bird)">
			<use href="#rome-bird" x="235" y="61" />
			<use href="#rome-bird" transform="translate(252 53) scale(.7)" />
			<use href="#rome-bird" transform="translate(226 54) scale(.5)" />
		</g>

		<!-- Distant hills, ruins and umbrella pines -->
		<path
			fill="var(--far)"
			d="M-77 217v-5h22v-3h14v-3h14v-5h12v-5h5v-6h7v-7h9v-8h4v-8h5v-9h7v-10h7v-8h8v-6h6v-8h9v-6h10v-7h10v4h10v4h9v6h9v24h152v-17h11v-5h12v-5h6v-4h8v-4h8v-5h8v5h8v2h9v4h10v-4h10v-3h10v9h8v3h12v-4h8v5h15v8h8v4h15v-7h14v10h12v5h10v7h15v10h14v7h8v9h15v5h12v8h22v8h19v7h28v6h12v12H-77z"
		/>
		<g fill="var(--middle)">
			<path
				d="M-90 218v-2h18v-2h26v-4h16v-3h11v-5h7v-6h10v-5h8v-7h5v-5h9v-9h6v-10h7v-6h7v-8h6v-13h9v7h6v-8h5v-6h5v44h204v-30h8v-3h5v-4h6v-11h4v-4h1v4h3v14h9v-6h10v-4h13v11h10v-4h8v6h9v4h11v-6h10v9h13v6h5v4h10v-5h12v11h20v14h18v8h10v5h23v5h19v9h21v6h20v4h19v5h29v11H-90z"
			/>
			<use href="#rome-pine" transform="translate(23 117) scale(.63)" />
			<use href="#rome-pine" transform="translate(301 103) scale(.72)" />
			<use href="#rome-cypress" transform="translate(58 107) scale(.69)" />
		</g>

		<!-- The far wall is visible through the broken upper tiers. -->
		<path fill="var(--shade)" d="M188 88h36v4h13v4h10v5h11v5h10v4h8v5h5v7h6v10h6v31H188z" />
		<path
			fill="var(--far)"
			d="M227 97h8v8h-8zm12 4h7v8h-7zm11 5h6v7h-6zm10 5h5v6h-5zm9 5h5v5h-5z"
		/>
		<path
			fill="var(--light)"
			d="M210 87h15v3h12v4h11v5h10v5h10v5h9v5h5v3h-7v-4h-8v-5h-10v-5h-11v-5h-10v-4h-12v-3h-14z"
		/>
		<path fill="var(--arch)" d="M67 158h227v23h-9v6h-12v4h-18v4h-20v6H107v-6H88v-6H76v-5h-9z" />
		{#each bays as [x, ground, width, height, storeys, light], i}
			{@const count = Math.min(3, storeys)}
			<g transform="translate({x} {ground}) scale({width / 22} {height / 32})" class="tone-{light}">
				<use href="#rome-arch-{count}" y={-32 * count} />
				{#each [1, 2, 3] as floor}
					{#if floor <= count && ((i + 2 * floor) % 5 === 0 || (i === 8 && floor === 1))}
						<use href="#rome-lamp" y={-32 * floor} />
					{/if}
				{/each}
				{#if storeys === 4}
					<use href="#rome-attic" y="-120" />
				{/if}
			</g>
		{/each}
		<path
			fill="var(--stone)"
			d="M193 62h2v-3h5v7h3v6h4v6h5v5h6v7h-14v-7h-5V69h-6zm24 37h6v6h3v5h4v4h3v7h7v8h-18z"
		/>
		<path
			fill="var(--light)"
			d="M193 58h8v7h3v6h4v6h5v5h6v6h-2v-4h-6v-5h-5v-6h-4v-6h-3v-7h-6zm27 39h4v7h3v5h4v4h3v7h7v6h-2v-4h-7v-7h-3v-4h-4v-5h-3v-7h-2z"
		/>

		<!-- A small pennant at the highest point of the arcade. -->
		<path fill="var(--arch)" d="M158 19h2v43h-2z" />
		<path fill="#ffc272" d="M159 17h2v44h-1V21h-2v-4z" />
		<g class="banner">
			<path fill="#ed493c" d="M161 22h15v2h7v2h10v-1h5v16h-5v1h-11v-2h-8v-2h-13z" />
			<path fill="#ff8546" d="M161 22h15v2h7v2h10v-1h5v3h-5v1h-12v-2h-6v-2h-14z" />
			<path fill="#b52531" d="M176 33h4v6h3v2h-7zm16 4h6v4h-6z" />
			<path
				fill="#fff3c9"
				d="M165 26h3v2h2v2h1v-2h2v-2h3v3h-2v2h-2v1h2v2h2v2h-3v-2h-2v-1h-1v1h-2v2h-3v-2h2v-2h1v-2h-1v-1h-2z"
			/>
		</g>
		<g fill="var(--near)">
			<use href="#rome-pine" x="35" y="137" />
			<use href="#rome-cypress" x="68" y="139" />
			<use href="#rome-pine" transform="translate(282 125) scale(1.34)" />
			<use href="#rome-cypress" transform="translate(272 147) scale(.8)" />
			<path
				d="M-154 224v-5h31v-2h25v-2h18v-2h21v-2h14v-2h20v-3h12v-3h9v-3H9v-4h7v-3h8v-4h7v-5h7v-8h6v3h12v-7h14v6h12v-4h4v11h10v4h15v9h94v-2h31v-4h23v-6h10v-9h9v-4h15v-7h14v4h8v-6h7v4h12v6h8v5h13v-3h7v5h12v6h8v3h7v4h10v3h7v3h14v2h12v4h9v2h22v3h14v3h18v2h29v4h31v7H-154z"
			/>
		</g>

		<!-- Extend the foreground to the edges of the viewport. -->
		<path
			fill="var(--ground)"
			d="M-2000 222H-145v-1h62v-2h33v-2h23v-2h11v-2H3v-4h9v-3h9v-4h8v-6h6v-3h7v-9h12v-4h8v-15h4v22h9v4h9v-4h8v5h9v4h19v5h41v4h49v-3h29v-4h15v-5h7v-4h16v-7h12v-5h9v3h12v-6h9v2h7v-8h8v13h10v4h8v5h10v4h6v4h15v4h13v3h11v6h13v3h25v2h30v3h46v2H2000v4h-4000z"
		/>
		<g fill="var(--stone)" opacity=".8">
			<path
				d="M106 204h24v1h-24zm30 3h47v2h-47zm32-6h48v1h-48zm29 5h14v2h-14zm23-4h25v1h-25zm2 10h11v1h-11zm-71-17h11v1h-11zm-72-1h12v1H79zm16 18h15v1H95zm171-17h14v1h-14z"
			/>
		</g>
		<path
			fill="#ffb258"
			d="M145 202h8v1h-8zm28 7h15v1h-15zm19-5h9v1h-9zm-32 10h6v1h-6zM74 178h2v2h-2zm-15 9h2v2h-2zm30 14h2v2h-2zm184-20h2v2h-2zm36-16h2v2h-2zm-27 27h2v2h-2z"
		/>
	</g>
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		overflow: visible;
		--speck: #318b86;
		--glow: #ffda84;
		--cloud: #fff;
		--bird: #473b37;
		--arch: #10373c;
		--shade: #1a5759;
		--stone: #db8d50;
		--light: #fff3bd;
		--far: #9dc9b6;
		--middle: #569e8c;
		--near: #1c5f58;
	}
	:global(.dark) svg {
		--speck: #adfff1;
		--glow: #c16954;
		--cloud: #578586;
		--arch: #091c29;
		--shade: #0c303e;
		--stone: #ce7554;
		--light: #ffe09a;
		--far: #43666b;
		--middle: #234a52;
		--near: #0b2a34;
	}

	.tone-0 {
		color: #1c5255;
		--edge: #298478;
	}
	.tone-1 {
		color: #21756c;
		--edge: #44ac8e;
	}
	.tone-2 {
		color: #429982;
		--edge: #9cd6a3;
	}
	.tone-3 {
		color: #939d73;
		--edge: #ffe8a3;
	}
	.tone-4 {
		color: #d78c59;
		--edge: var(--light);
	}
	:global(.dark) .tone-0 {
		color: #123143;
		--edge: #215162;
	}
	:global(.dark) .tone-1 {
		color: #174850;
		--edge: #317683;
	}
	:global(.dark) .tone-2 {
		color: #216763;
		--edge: #64b49a;
	}
	:global(.dark) .tone-3 {
		color: #987455;
		--edge: #ffca7b;
	}
	:global(.dark) .tone-4 {
		color: #ca7051;
	}

	/* Tint the landscape and shadowed stone, keeping the sunlit edges warm. */
	:global([data-brand-colors]) svg {
		--speck: var(--brand-ink);
		--arch: color-mix(in srgb, var(--brand-primary) 16%, #071021);
		--shade: color-mix(in srgb, var(--brand-primary) 30%, #09121e);
		--far: color-mix(in srgb, var(--brand-secondary) 42%, var(--horizon));
		--middle: color-mix(in srgb, var(--brand-primary) 65%, var(--horizon));
		--near: color-mix(in srgb, var(--brand-primary) 28%, var(--ground));
	}

	:global([data-brand-colors]) .tone-0 {
		color: color-mix(in srgb, var(--shade) 80%, var(--far));
		--edge: var(--middle);
	}

	:global([data-brand-colors]) .tone-1 {
		color: color-mix(in srgb, var(--shade) 55%, var(--middle));
		--edge: color-mix(in srgb, var(--middle) 70%, var(--light));
	}

	:global([data-brand-colors]) .tone-2 {
		color: var(--middle);
		--edge: color-mix(in srgb, var(--middle) 35%, var(--light));
	}

	@media (prefers-reduced-motion: no-preference) {
		.clouds {
			animation: drift 4s steps(8) both;
		}
		.banner {
			animation: wave 1.3s steps(3) 3;
			transform-origin: 161px 22px;
		}
	}
	@keyframes drift {
		from {
			transform: translateX(8px);
		}
	}
	@keyframes wave {
		50% {
			transform: skewY(-6deg);
		}
	}
</style>
