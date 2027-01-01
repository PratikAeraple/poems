type Label = { id: string; title: string; slug: string; isVisible?: boolean };

export function PoemTaxonomyPicker({ categories, tags, selectedCategories = [], selectedTags = [] }: { categories: Label[]; tags: Label[]; selectedCategories?: string[]; selectedTags?: string[] }) {
  return <div className="poem-taxonomy-picker">
    <fieldset className="field collection-picker"><legend>Categories</legend>{categories.length ? categories.map((category) => <label className="check-row" key={category.id}><input type="checkbox" name="categoryIds" value={category.id} defaultChecked={selectedCategories.includes(category.id)} />{category.title}{category.isVisible === false ? <span className="field-hint">Hidden</span> : null}</label>) : <span className="field-hint">Create a category to organize and filter public writing.</span>}</fieldset>
    <fieldset className="field collection-picker"><legend>Tags</legend>{tags.length ? tags.map((tag) => <label className="check-row" key={tag.id}><input type="checkbox" name="tagIds" value={tag.id} defaultChecked={selectedTags.includes(tag.id)} />{tag.title}</label>) : <span className="field-hint">Create tags to add more specific topics to writing.</span>}</fieldset>
  </div>;
}
