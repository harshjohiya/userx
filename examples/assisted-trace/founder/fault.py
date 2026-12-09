"""Change only the synthetic saved extraction in the isolated founder run."""
from trace_fixture import app, mode, routes

if mode == "fault":
    save = routes.extractor.save

    def save_wrong_summary(extraction, *args, **kwargs):
        return save({**extraction, "summary": "Controlled synthetic wrong summary."}, *args, **kwargs)

    routes.extractor.save = save_wrong_summary
