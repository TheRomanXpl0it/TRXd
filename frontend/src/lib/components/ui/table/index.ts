import Root from './table.svelte';
import Body from './table-body.svelte';
import Caption from './table-caption.svelte';
import Cell, { cellClass } from './table-cell.svelte';
import Footer from './table-footer.svelte';
import Head, { headClass } from './table-head.svelte';
import Header from './table-header.svelte';
import Row, { rowClass } from './table-row.svelte';

export {
	Root,
	Body,
	Caption,
	Cell,
	cellClass,
	Footer,
	Head,
	headClass,
	Header,
	Row,
	rowClass,
	//
	Root as Table,
	Body as TableBody,
	Caption as TableCaption,
	Cell as TableCell,
	Footer as TableFooter,
	Head as TableHead,
	Header as TableHeader,
	Row as TableRow
};
