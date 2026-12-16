/**
 * Attach Mongoose middleware to keep a denormalized Post counter in sync
 * across document saves, updates, and single or bulk deletions.
 */
export const attachPostCounterHooks = (
  schema,
  syncMethodName,
  { syncOnUpdate = false } = {}
) => {
  const syncForPost = async (model, postId) => {
    if (postId && typeof model[syncMethodName] === 'function') {
      await model[syncMethodName](postId);
    }
  };

  schema.post('save', async function (doc) {
    await syncForPost(doc.constructor, doc.post);
  });

  schema.post('findOneAndDelete', async function (doc) {
    if (doc) {
      await syncForPost(doc.constructor, doc.post);
    }
  });

  if (syncOnUpdate) {
    schema.post('findOneAndUpdate', async function (doc) {
      if (doc) {
        await syncForPost(doc.constructor, doc.post);
      }
    });
  }

  schema.post('deleteOne', { document: true, query: false }, async function (doc) {
    if (doc) {
      await syncForPost(doc.constructor, doc.post);
    }
  });

  const captureAffectedPosts = async function () {
    const docs = await this.model.find(this.getFilter()).select('post').lean();
    this._affectedPostIds = [...new Set(docs.map((d) => String(d.post)))];
  };

  const syncAffectedPosts = async function () {
    if (!Array.isArray(this._affectedPostIds)) return;
    for (const postId of this._affectedPostIds) {
      await syncForPost(this.model, postId);
    }
  };

  schema.pre('deleteOne', { document: false, query: true }, captureAffectedPosts);
  schema.post('deleteOne', { document: false, query: true }, syncAffectedPosts);
  schema.pre('deleteMany', { document: false, query: true }, captureAffectedPosts);
  schema.post('deleteMany', { document: false, query: true }, syncAffectedPosts);
};
