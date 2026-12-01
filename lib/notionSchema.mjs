export const DATABASE_TITLE = "Ark Desk Issues";

export function issueDatabaseProperties() {
  return {
    Title: { title: {} },
    ID: { rich_text: {} },
    Status: {
      select: {
        options: [
          { name: "Backlog", color: "gray" },
          { name: "Todo", color: "blue" },
          { name: "In Progress", color: "yellow" },
          { name: "In Review", color: "purple" },
          { name: "Done", color: "green" },
          { name: "Canceled", color: "red" },
        ],
      },
    },
    Team: {
      select: {
        options: [
          { name: "Dev", color: "blue" },
          { name: "Operations", color: "orange" },
          { name: "Finance", color: "green" },
          { name: "Education", color: "pink" },
        ],
      },
    },
    Assignee: { rich_text: {} },
    Priority: {
      select: {
        options: [
          { name: "Urgent", color: "red" },
          { name: "High", color: "orange" },
          { name: "Medium", color: "yellow" },
          { name: "Low", color: "gray" },
        ],
      },
    },
    Due: { date: {} },
    Labels: { multi_select: {} },
    Project: { rich_text: {} },
    Cycle: { rich_text: {} },
    Agent: {
      select: {
        options: [
          { name: "Duet", color: "purple" },
          { name: "Grokbot", color: "green" },
        ],
      },
    },
    Summary: { rich_text: {} },
    Link: { url: {} },
  };
}
