import { Suspense } from "react";
import { ChatScreen } from "./ChatScreen";

// The id is only known at request time (cacheComponents): resolve it inside Suspense.
export default function ChatPage({ params }: PageProps<"/chat/[id]">) {
  return (
    <Suspense>
      <ChatParams params={params} />
    </Suspense>
  );
}

async function ChatParams({ params }: { params: PageProps<"/chat/[id]">["params"] }) {
  const { id } = await params;
  return <ChatScreen key={id} id={decodeURIComponent(id)} />;
}
