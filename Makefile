.PHONY: run run-podman down

run:
	docker compose up --build

run-podman:
	podman compose -f docker-compose.yaml -f compose.podman.yaml up --build

down:
	docker compose down -v
