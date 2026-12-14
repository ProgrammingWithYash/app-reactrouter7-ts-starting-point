import type { Route } from "./+types/api.events";
import { receiveEvent } from "~/signed.server";

// Where Flicksell tells the app that something in a store changed. Nothing
// arrives here until flicksell.app.toml has an [[events.subscription]] whose
// uri is "/api/events": take the comment marks off the example there, and run
// `flicksell app dev` again.
export async function action({ request }: Route.ActionArgs) {
	const event = await receiveEvent(request);

	// Flicksell waits five seconds for a 2xx and tries again later without one,
	// so anything slow belongs after the answer, not before it.
	console.log(`[event] ${event.topic} ${event.action} in ${event.shop} (${event.handle})`, event.body.fields_changed ?? "");

	return new Response(null, { status: 204 });
}
