<script lang="ts">
	import { formatDateTime } from '../format';

	let {
		pushedAt,
		label,
		align = 'right'
	}: { pushedAt: string; label: string; align?: 'left' | 'right' } = $props();
</script>

<span class="project-updated" class:project-updated-left={align === 'left'}>
	Updated
	<time datetime={pushedAt} title={formatDateTime(pushedAt)}>
		{label}
	</time>
</span>
