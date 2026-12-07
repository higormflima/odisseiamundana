import type { APIRoute } from 'astro';
import { motorhomeCostPaths } from '../../../../views/paths.ts';

export const getStaticPaths = () => motorhomeCostPaths('en');

export const GET: APIRoute = ({ props }) => new Response(JSON.stringify(props.rows), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
