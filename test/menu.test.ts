import type { Context } from "../src/deps.deno.ts";
import { ConversationMenuPool, ConversationMenuRange } from "../src/menu.ts";
import { assertEquals, assertThrows, describe, it } from "./deps.test.ts";

type Transformer = (
    prev: (method: string, payload: unknown) => Promise<unknown>,
    method: string,
    payload: Record<string, unknown>,
) => Promise<unknown>;

async function render(
    build: (pool: ConversationMenuPool<Context>) => unknown,
) {
    const pool = new ConversationMenuPool<Context>();
    const menu = build(pool);
    let transformers: Transformer[] = [];
    const ctx = {
        api: {
            config: {
                use: (...fns: Transformer[]) => transformers = fns,
            },
        },
        has: () => false,
    } as unknown as Context;
    pool.install(ctx);
    const payload: Record<string, unknown> = { reply_markup: menu };
    await transformers[0](
        (_method, p) => Promise.resolve(p),
        "sendMessage",
        payload,
    );
    return (payload.reply_markup as { inline_keyboard: unknown[][] })
        .inline_keyboard;
}

describe("ConversationMenuRange button styles", () => {
    it("renders style, icon, and disabled buttons like the menu plugin", async () => {
        const keyboard = await render((pool) =>
            pool.create("menu")
                .text("A").danger()
                .text("B").success().row()
                .text("C").primary()
                .text("D").icon("5368324170671202286").row()
                .text({ text: "E", style: "danger" })
                .disabled("F")
                .url({ text: "G", style: "success" }, "https://example.com")
        );
        const flat = keyboard.flat() as Record<string, unknown>[];
        assertEquals(flat[0].style, "danger");
        assertEquals(flat[1].style, "success");
        assertEquals(flat[2].style, "primary");
        assertEquals(flat[3].icon_custom_emoji_id, "5368324170671202286");
        assertEquals(flat[4].style, "danger");
        assertEquals(flat[5], { text: "F", disabled: {} });
        assertEquals(flat[6].style, "success");
        assertEquals(flat[6].url, "https://example.com");
        // Callback buttons keep their callback data (incl. outdated hash)
        assertEquals(typeof flat[0].callback_data, "string");
    });

    it("supports dynamic styles and icons", async () => {
        const keyboard = await render((pool) =>
            pool.create("dyn")
                .text("A").style(() => "primary")
                .icon(() => "123")
        );
        const btn = keyboard[0][0] as Record<string, unknown>;
        assertEquals(btn.style, "primary");
        assertEquals(btn.icon_custom_emoji_id, "123");
    });

    it("throws when styling before adding a button", () => {
        const range = new ConversationMenuRange<Context>();
        assertThrows(() => range.danger(), Error, "Need to add a button");
        assertThrows(() => range.icon("123"), Error, "Need to add a button");
    });
});
