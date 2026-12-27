<script lang="ts">
	import AdminDirectory from '$lib/components/admin/AdminDirectory.svelte';
	import DirectoryRole from '$lib/components/admin/DirectoryRole.svelte';
	import EntryField from '$lib/components/entry/EntryField.svelte';
</script>

<AdminDirectory Role={DirectoryRole} PasswordField={EntryField} />
