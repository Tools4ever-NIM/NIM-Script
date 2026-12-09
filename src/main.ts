import { HttpError } from "./nimHost";

async function run (): Promise<void> {
  // Here you can put calls to your script functions to test them.
}

run().catch((error: unknown) => {
  if (error instanceof HttpError) {
    console.error(error.data);
  }
  console.error(error)
})