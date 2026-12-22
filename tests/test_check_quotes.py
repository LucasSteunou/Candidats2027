from tools.check_quotes import found, html_text, normalize, quotes

PAGE = normalize(html_text("<p>Croire <em>en</em> nous, c’est\n<script>« jamais »</script>baisser le déficit de 100&nbsp;Md€.</p><p>Et investir.</p>"))


def test_a_quote_is_found_whatever_its_typography() -> None:
    assert found("croire en nous, c'est baisser le déficit de 100 Md€", [PAGE])
    assert found("Croire en nous (…) investir", [PAGE])
    assert found("[Il faut] baisser le déficit", [PAGE])
    assert found("baisser le de\u0301ficit", [PAGE])  # an accent stored as a separate character


def test_a_changed_word_or_hidden_text_is_not_found() -> None:
    assert not found("Croire en vous", [PAGE])
    assert not found("jamais", [PAGE])
    assert not found("Croire en nous", [])


def test_quotes_are_read_between_french_guillemets() -> None:
    assert quotes("Il dit « oui » puis « peut-être ».") == ["oui", "peut-être"]
