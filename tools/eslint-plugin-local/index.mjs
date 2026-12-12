const noComments = {
  meta: {
    type: "problem",
    docs: { description: "Comments are banned." },
    schema: [],
    messages: { comment: "[no-comments] Comments are not allowed." },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({ loc: comment.loc, messageId: "comment" });
        }
      },
    };
  },
};

const local = { rules: { "no-comments": noComments } };

export { local };
