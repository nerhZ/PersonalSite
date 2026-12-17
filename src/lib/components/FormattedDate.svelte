<script lang="ts">
	import { formatDate } from '../format';

	let { date }: { date: string } = $props();
</script>

<time datetime={date}>{formatDate(date)}</time>
