<script>
	import { jsonLdScript } from '#lib/security/jsonLd.js';

	/** @type {{ schema: object }} */
	let { schema } = $props();
</script>

<svelte:head>
	{@html `<script type="application/ld+json">${jsonLdScript(schema)}<` + `/script>`}
</svelte:head>
