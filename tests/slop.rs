use laravel::testing::prelude::*;
use serde_json::Value;

const ORIGIN: &str = "A bored developer had not used all of his Claude Code credits by the end of the week. He had some to spare. So here we are, building slop.";

fn ledger() -> Value {
    serde_json::from_str(include_str!("../slop/ledger.json")).expect("ledger.json is valid")
}

fn messages() -> Vec<String> {
    ledger()["human_messages"]["messages"]
        .as_array()
        .expect("a list of messages")
        .iter()
        .map(|message| message.as_str().expect("a message").to_owned())
        .collect()
}

fn total(part: &str, measure: &str) -> u64 {
    ledger()[part]["totals"][measure].as_u64().expect("a total")
}

#[laravel::test]
async fn the_slop_page_tells_the_story_and_carries_the_first_and_last_message(app: Application) {
    let messages = messages();
    let last = messages.len() - 1;

    app.get("/slop")
        .await
        .assert_ok()
        .assert_header_missing("set-cookie")
        .assert_inertia()
        .component("Slop")
        .equals("origin", ORIGIN)
        .has_count("ledger.human_messages.messages", messages.len())
        .equals("ledger.human_messages.messages.0", messages[0].as_str())
        .equals(
            &format!("ledger.human_messages.messages.{last}"),
            messages[last].as_str(),
        )
        .etc();
}

#[laravel::test]
async fn the_receipts_add_the_planning_and_the_build(app: Application) {
    let messages = messages();

    app.get("/slop")
        .await
        .assert_inertia()
        .equals(
            "receipts.agents",
            total("planning", "agents") + total("build", "agents"),
        )
        .equals(
            "receipts.tokens",
            total("planning", "subagent_tokens") + total("build", "subagent_tokens"),
        )
        .equals(
            "receipts.tool_calls",
            total("planning", "tool_calls") + total("build", "tool_calls"),
        )
        .equals("receipts.human_messages", messages.len())
        .satisfies("receipts.commits", |commits: u64| commits > 0)
        .satisfies("receipts.tests", |tests: u64| tests > 0)
        .etc();
}

#[laravel::test]
async fn every_line_has_its_numbers_filled_in(app: Application) {
    app.get("/slop")
        .await
        .assert_inertia()
        .satisfies("lines", |lines: Vec<String>| {
            !lines.is_empty() && lines.iter().all(|line| !line.contains('{') && !line.contains('}'))
        })
        .etc();
}

#[laravel::test]
async fn the_build_facts_are_served_as_this_build_has_them(app: Application) {
    let response = app.get("/slop/build.json").await;

    response
        .assert_ok()
        .assert_header("content-type", "application/json")
        .assert_header_missing("set-cookie");
    assert_eq!(
        response.json(),
        serde_json::from_str::<Value>(include_str!("../slop/build.json")).expect("build.json is valid")
    );
}

#[laravel::test]
async fn the_error_page_carries_a_filled_footer_line_too(app: Application) {
    app.get("/no-such-page")
        .await
        .assert_not_found()
        .assert_inertia()
        .component("Error")
        .satisfies("slop_footer", |line: String| {
            !line.is_empty() && !line.contains('{') && !line.contains('}')
        })
        .etc();
}

#[laravel::test]
async fn every_page_carries_a_filled_footer_line(app: Application) {
    for path in ["/", "/slop"] {
        app.get(path)
            .await
            .assert_inertia()
            .satisfies("slop_footer", |line: String| {
                !line.is_empty() && !line.contains('{') && !line.contains('}')
            })
            .etc();
    }
}
