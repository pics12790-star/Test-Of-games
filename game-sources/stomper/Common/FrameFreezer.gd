extends Node

var freeze_count = 0

func freeze(duration: float) -> void:
	freeze_count += 1
	get_tree().paused = true
	yield(get_tree().create_timer(duration), "timeout")
	freeze_count = max(0,freeze_count-1)
	get_tree().paused = freeze_count > 0 or CellarTelemetry.external_paused
